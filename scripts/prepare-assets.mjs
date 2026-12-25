import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { pathToFileURL } from "node:url";

// Hash file names and bytes, including generated files. A deleted chunk,
// a branch switch or an edited chapter must invalidate a previous hit.
function digest(root, paths) {
  const hash = createHash("sha256").update(process.version);
  function visit(relative) {
    const file = path.join(root, relative);
    const stat = fs.statSync(file, { throwIfNoEntry: false });
    if (!stat) return;
    if (stat.isDirectory()) {
      for (const child of fs.readdirSync(file).sort()) {
        visit(path.join(relative, child));
      }
    } else {
      const bytes = fs.readFileSync(file);
      hash.update(JSON.stringify([relative, bytes.length])).update(bytes);
    }
  }
  for (const relative of paths) visit(relative);
  return hash.digest("hex");
}

function generate(root, mode) {
  const options = { cwd: root, stdio: "inherit" };
  if (mode === "build") {
    execFileSync(process.execPath, ["scripts/build-chapter.mjs"], options);
  }
  execFileSync(
    process.execPath,
    [
      "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
      "scripts/build-static-data.mjs",
    ],
    options,
  );
  execFileSync("python3", ["scripts/subset-fonts.py"], options);
}

export function prepareAssets(root, mode, ci, run = generate) {
  if (mode !== "dev" && mode !== "build")
    throw new Error("Expected dev or build");
  if (ci) return run(root, mode);
  const stamp = path.join(root, ".next/cache", `scripture-${mode}.sha256`);
  const inputs = [
    "data",
    "scripts/prepare-assets.mjs",
    "scripts/build-chapter.mjs",
    "scripts/build-static-data.mjs",
    "scripts/fetch-fonts.mjs",
    "scripts/subset-fonts.py",
    "src/lib/chapter.ts",
  ];
  const assets = ["src/fonts", "public/data", "public/sw-version.js"];
  // Dev consumes committed chapters. Only a production build regenerates them.
  if (mode === "dev") inputs.push("src/data");
  else assets.push("src/data");

  const source = digest(root, inputs);
  const current = () => source + digest(root, assets);
  if (fs.existsSync(stamp) && fs.readFileSync(stamp, "utf8") === current()) {
    console.log("Reusing verified scripture assets and fonts.");
  } else {
    run(root, mode);
    if (source === digest(root, inputs)) {
      fs.mkdirSync(path.dirname(stamp), { recursive: true });
      fs.writeFileSync(stamp, current());
    }
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  prepareAssets(
    path.resolve(import.meta.dirname, ".."),
    process.argv[2],
    process.env.CI,
  );
}

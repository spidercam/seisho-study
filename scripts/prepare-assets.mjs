import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { pathToFileURL } from "node:url";

// Hash file names and bytes, including generated files. A deleted chunk,
// a branch switch or an edited chapter must invalidate a previous hit.
export function digest(root, paths, metadataOnly = false) {
  const hash = createHash("sha256").update(process.version);
  function visit(relative) {
    const file = path.join(root, relative);
    const stat = fs.statSync(file, { throwIfNoEntry: false, bigint: true });
    if (!stat) return;
    if (stat.isDirectory()) {
      for (const child of fs.readdirSync(file).sort()) {
        visit(path.join(relative, child));
      }
    } else if (metadataOnly) {
      hash.update(
        JSON.stringify([
          relative,
          String(stat.ino),
          String(stat.size),
          String(stat.ctimeNs),
          String(stat.mtimeNs),
        ]),
      );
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
  const threadpool =
    process.env.UV_THREADPOOL_SIZE ??
    String(Math.max(4, Math.min(8, os.availableParallelism())));
  execFileSync(
    process.execPath,
    [
      "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
      "scripts/build-static-data.mjs",
      "--fonts",
    ],
    {
      ...options,
      env: { ...process.env, UV_THREADPOOL_SIZE: threadpool },
    },
  );
}

export function prepareAssets(root, mode, ci, run = generate) {
  if (mode !== "dev" && mode !== "build")
    throw new Error("Expected dev or build");
  if (ci) return run(root, mode);
  const stamp = (kind) =>
    path.join(root, ".next/cache", `scripture-${kind}.sha256`);
  const inputs = [
    "data",
    "scripts/prepare-assets.mjs",
    "scripts/build-chapter.mjs",
    "scripts/parse-kjv.mjs",
    "scripts/build-static-data.mjs",
    "scripts/fetch-fonts.mjs",
    "scripts/subset-fonts.py",
    "src/lib/chapter.ts",
  ];
  const assets = ["src/fonts", "public/data", "public/sw-version.js"];
  const source = digest(root, inputs);
  const chapters = () => digest(root, ["src/data"]);
  const current = (chapterHash) => source + chapterHash + digest(root, assets);
  // A build also runs both dev generators. Dev never regenerates chapters,
  // so its stamp cannot establish that the production inputs were processed.
  const candidates = mode === "dev" ? ["dev", "build"] : ["build"];
  const saved = candidates.map(stamp).filter((file) => fs.existsSync(file));
  const before = saved.length || mode === "dev" ? chapters() : null;
  if (saved.length) {
    const signature = current(before);
    if (saved.some((file) => fs.readFileSync(file, "utf8") === signature)) {
      console.log("Reusing verified scripture assets and fonts.");
      return;
    }
  }

  run(root, mode);
  const after = chapters();
  if (
    source === digest(root, inputs) &&
    (mode === "build" || before === after)
  ) {
    fs.mkdirSync(path.dirname(stamp(mode)), { recursive: true });
    fs.writeFileSync(stamp(mode), current(after));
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

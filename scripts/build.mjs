import { execFileSync } from "node:child_process";
import { hash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { digest, prepareAssets } from "./prepare-assets.mjs";

function inputs(root, env) {
  const files = fs
    .readdirSync(root, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() &&
        entry.name !== "next-env.d.ts" &&
        !entry.name.endsWith(".tsbuildinfo"),
    )
    .map((entry) => entry.name)
    .sort();
  const publicEnv = Object.keys(env)
    .filter((key) => key.startsWith("NEXT_PUBLIC_") || key === "NODE_ENV")
    .sort()
    .map((key) => [key, env[key]]);
  // SITE_MODIFIED is baked into the sitemap and structured data.
  return hash(
    "sha256",
    JSON.stringify([
      new Date().toISOString().slice(0, 10),
      publicEnv,
      digest(root, [
        ...files,
        "src",
        "public",
        "data",
        "scripts",
        "tests",
        "node_modules/.pnpm/lock.yaml",
        ".next/cache/scripture-build.sha256",
      ]),
    ]),
  );
}

function exportSite(root, args) {
  execFileSync(
    process.execPath,
    [path.join(root, "node_modules/next/dist/bin/next"), "build", ...args],
    { cwd: root, stdio: "inherit" },
  );
}

export function build(
  root,
  env,
  run = exportSite,
  prepare = prepareAssets,
  args = [],
) {
  const cacheable = !env.CI && args.length === 0;
  const stamp = path.join(root, ".next/cache/export.sha256");
  // Check every output's identity and change time without reading hundreds
  // of MB of generated HTML, RSC payloads, fonts and duplicate public data.
  const outputs = () =>
    digest(
      root,
      ["out", "next-env.d.ts", ".next/BUILD_ID", ".next/types"],
      true,
    );
  if (
    cacheable &&
    fs.existsSync(stamp) &&
    fs.readFileSync(stamp, "utf8") === inputs(root, env) + outputs()
  ) {
    console.log("Reusing unchanged local production export in out/.");
    return;
  }
  fs.rmSync(stamp, { force: true });
  prepare(root, "build", env.CI);
  if (!cacheable) return run(root, args);

  const before = inputs(root, env);
  run(root, args);
  if (
    before === inputs(root, env) &&
    fs.existsSync(path.join(root, "out/index.html"))
  ) {
    fs.mkdirSync(path.dirname(stamp), { recursive: true });
    fs.writeFileSync(stamp, before + outputs());
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  build(
    path.resolve(import.meta.dirname, ".."),
    process.env,
    exportSite,
    prepareAssets,
    process.argv.slice(2),
  );
}

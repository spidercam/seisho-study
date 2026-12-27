// Picks the newest stable pnpm 12.x that is at least one day old and can
// write that exact pin into package.json. npm's `latest` dist-tag can lag a
// stable release (12.27.0 was tagged `next-12` while `latest` stayed on
// 12.26.0), so this reads the registry time map instead of a dist-tag.
//
// Dependabot does not bump `packageManager`. The weekly workflow in
// .github/workflows/pnpm-pin.yml calls this script.

import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { release } from "../.github/scripts/pnpm-release.mjs";

const PREFIX = "12";

export function currentPnpmPin(packageJson) {
  const match = packageJson.match(
    /"packageManager": "pnpm@(\d+\.\d+\.\d+)(?:\+[^"]*)?"/,
  );
  if (!match) {
    throw new Error(
      'package.json has no exact "packageManager": "pnpm@x.y.z" pin',
    );
  }
  return match[1];
}

export function pinPackageManager(packageJson, version) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(`Refusing to pin non-release version ${version}`);
  }
  if (!/"packageManager": "pnpm@[^"]+"/.test(packageJson)) {
    throw new Error('package.json has no "packageManager": "pnpm@..." field');
  }
  return packageJson.replace(
    /"packageManager": "pnpm@[^"]+"/,
    `"packageManager": "pnpm@${version}"`,
  );
}

// `mise lock pnpm@x.y.z` records that exact request. mise.toml asks for the
// "12" prefix, and the lockfile specifier has to stay in step with it.
export function restorePnpmSpecifier(lockText) {
  const marker = "[[tools.pnpm]]";
  const start = lockText.indexOf(marker);
  if (start === -1) {
    throw new Error("mise.lock has no [[tools.pnpm]] entry");
  }
  const nextTable = lockText.indexOf("\n[[", start + marker.length);
  const end = nextTable === -1 ? lockText.length : nextTable;
  const block = lockText.slice(start, end);
  if (!/^specifiers = \["[^"]+"\]$/m.test(block)) {
    throw new Error("mise.lock pnpm entry has no specifiers line");
  }
  const fixed = block.replace(
    /^specifiers = \["[^"]+"\]$/m,
    `specifiers = ["${PREFIX}"]`,
  );
  return lockText.slice(0, start) + fixed + lockText.slice(end);
}

function writeOutput(key, value) {
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`);
  }
  console.log(`${key}=${value}`);
}

async function resolve() {
  const packagePath = new URL("../package.json", import.meta.url);
  const packageJson = readFileSync(packagePath, "utf8");
  const previous = currentPnpmPin(packageJson);
  const { version } = await release();
  const changed = version !== previous;
  if (changed) {
    writeFileSync(packagePath, pinPackageManager(packageJson, version));
  }
  writeOutput("previous", previous);
  writeOutput("version", version);
  writeOutput("changed", changed ? "true" : "false");
}

function pinArg(version) {
  const packagePath = new URL("../package.json", import.meta.url);
  const packageJson = readFileSync(packagePath, "utf8");
  const next = pinPackageManager(packageJson, version);
  if (next !== packageJson) writeFileSync(packagePath, next);
}

function restore() {
  const lockPath = new URL("../mise.lock", import.meta.url);
  const lockText = readFileSync(lockPath, "utf8");
  const next = restorePnpmSpecifier(lockText);
  if (next !== lockText) writeFileSync(lockPath, next);
}

const isDirectRun =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const command = process.argv[2];
  if (command === "--restore-specifier") {
    restore();
  } else if (command === "--pin") {
    pinArg(process.argv[3]);
  } else if (command === undefined) {
    await resolve();
  } else {
    throw new Error(`Unknown argument ${command}`);
  }
}

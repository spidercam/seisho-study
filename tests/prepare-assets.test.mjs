import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { prepareAssets } from "../scripts/prepare-assets.mjs";

test("asset reuse checks inputs, outputs and mode and is disabled in CI", (t) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "scripture-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  for (const dir of ["scripts", "src/data", "public/data", "data"]) {
    fs.mkdirSync(path.join(cwd, dir), { recursive: true });
  }
  const write = (name, content) =>
    fs.writeFileSync(path.join(cwd, name), content);
  const run = (mode, ci = false) => {
    let generated = false;
    prepareAssets(cwd, mode, ci, () => {
      generated = true;
      write("public/data/chunk.json", "[]");
    });
    return generated;
  };
  assert.ok(run("build"));
  assert.ok(!run("build"));
  assert.ok(!run("dev"), "a verified build already produced the dev assets");
  write("public/data/chunk.json", "edited");
  assert.ok(run("dev"));
  assert.ok(!run("dev"));
  write("src/data/john.json", "{}");
  assert.ok(run("dev"));
  assert.ok(!run("dev"));
  assert.ok(run("build"), "dev cannot certify generated chapters");
  write("data/source", "a");
  assert.ok(run("build"));
  write("data/source", "b");
  assert.ok(run("build"));
  write("public/data/chunk.json", "{}");
  assert.ok(run("build"));
  fs.unlinkSync(path.join(cwd, "public/data/chunk.json"));
  assert.ok(run("build"));
  assert.ok(run("build", true));
  write("scripts/build-chapter.mjs", "// updated");
  assert.throws(
    () =>
      prepareAssets(cwd, "build", false, () => {
        throw new Error("failed");
      }),
    /failed/,
  );
  assert.ok(run("build"));
});

test("dev does not certify chapters edited during generation", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "scripture-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "src/data"), { recursive: true });
  prepareAssets(root, "dev", false, () => {
    fs.writeFileSync(path.join(root, "src/data/john.json"), "{}");
  });
  let regenerated = false;
  prepareAssets(root, "dev", false, () => {
    regenerated = true;
  });
  assert.ok(regenerated);
});

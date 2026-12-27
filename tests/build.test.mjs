import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { build } from "../scripts/build.mjs";

test("local export reuse requires unchanged inputs and a complete successful build", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "seisho-build-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of ["src", "public", "out"])
    fs.mkdirSync(path.join(root, dir));
  const write = (file, value) => fs.writeFileSync(path.join(root, file), value);
  const run = (env = {}, duringBuild = () => {}) => {
    let built = false;
    build(
      root,
      env,
      () => {
        built = true;
        write("out/index.html", "page");
        write("out/index.txt", "data");
        duringBuild();
      },
      () => {},
    );
    return built;
  };

  assert.ok(run());
  assert.ok(!run());
  write("src/page.tsx", "first");
  assert.ok(run());
  write("src/page.tsx", "other");
  assert.ok(run());
  write("public/sw.js", "updated");
  assert.ok(run());
  write(".env.local", "NEXT_PUBLIC_BASE_PATH=/test");
  assert.ok(run());
  assert.ok(run({ NEXT_PUBLIC_BASE_PATH: "/another" }));
  assert.ok(run());
  assert.ok(!run());
  write("out/index.html", "edit");
  assert.ok(run());
  fs.unlinkSync(path.join(root, "out/index.txt"));
  assert.ok(run());
  assert.ok(run({ CI: "true" }));
  assert.ok(run(), "CI cannot certify local output");
  assert.ok(!run());

  assert.throws(
    () =>
      run({ NEXT_PUBLIC_BASE_PATH: "/broken" }, () => {
        throw new Error("failed");
      }),
    /failed/,
  );
  assert.ok(run());
  write("src/page.tsx", "before");
  assert.ok(run({}, () => write("src/page.tsx", "during")));
  assert.ok(run(), "an edit during a build prevents reuse");
  assert.ok(!run());
});

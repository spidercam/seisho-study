import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { gzipSync } from "node:zlib";
import { chromium } from "@playwright/test";
import ts from "typescript";
import { bloodEngine } from "./engine.mjs";

const read = (p) => readFileSync(p, "utf8");
const dir = mkdtempSync(`${tmpdir()}/search-`);
let wasm;
try {
  execFileSync(
    "blood",
    [
      "build",
      "seishoscan",
      "--release",
      "--target",
      "wasm32",
      "--emit",
      "cdylib",
      "-o",
      `${dir}/scan.wasm`,
    ],
    { cwd: "scripts/bench-search", stdio: ["ignore", 2, 2] },
  );
  wasm = readFileSync(`${dir}/scan.wasm`);
} finally {
  rmSync(dir, { recursive: true });
}
const compile = (source) =>
  ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;
const library = compile(read("src/lib/chapter.ts"));
const buckets = ["nt", "ot1", "ot2", "ot3", "ot4"];
// Use the production scan with data already loaded. No network or UI scheduling.
const baseline = `
const engine=(()=>{
 const exports={};
 const require=name=>{
  if(name==="@/lib/chapter")return lib;
  if(name==="@/lib/assets")return {};
  throw Error(name);
 };
 ${compile(read("src/lib/scripture-search.ts"))}
 return exports;
})();
function search(files,lang,query){
 const plan=engine.planSearch({query,scope:"all",searchJaEdition:"taisho",searchTranslation:lang==="bsb"?"BSB":"KJV"});
 return engine.scanSearch(plan,files,[]);
}
`;
const source = `
const lib=(()=>{const exports={};${library};return exports})();
const buckets=${JSON.stringify(buckets)};
${baseline}
const bloodEngine=${bloodEngine};
let files,runSearch,instance;
async function setup(kind){
 files=await (await fetch("https://bench.test/data")).json();
 if(kind==="blood"){
  instance=(await WebAssembly.instantiateStreaming(fetch("https://bench.test/scan.wasm"))).instance;
  runSearch=bloodEngine(instance.exports,lib,buckets);
 }else runSearch=search;
}
`;
const groups = {
  kjv: [
    "love",
    "the",
    "faith hope",
    '"in the beginning"',
    "righteousn",
    "Jesus Christ",
    "Melchizedek",
    "zzzmissing",
  ],
  bsb: [
    "grace",
    "God",
    "eternal life",
    '"kingdom of God"',
    "forgiv",
    "peace",
    "Abraham",
    "zzzmissing",
  ],
  ja: ["神", "主", "愛", "天地", "神 愛", "聖靈", "耶路撒冷", "不存在語"],
  kana: [
    "かみ",
    "イエス",
    "あい",
    "みことば",
    "ひかり",
    "アブラハム",
    "てん ち",
    "ヌヌヌヌ",
  ],
};
const browser = await chromium.launch({
  args: ["--js-flags=--expose-gc", "--enable-precise-memory-info"],
});
console.error(browser.version(), wasm.length, gzipSync(wasm).length);
const results = [];
try {
  for (const [group, queries] of Object.entries(groups)) {
    const lang = group === "kana" ? "ja" : group;
    const names = buckets.flatMap((k) => [
      `${lang}-${k}`,
      ...(group === "kana" ? [`${k}-readings`] : []),
    ]);
    const data =
      "{" +
      names
        .map(
          (n) => `${JSON.stringify(n)}:${read(`public/data/search/${n}.json`)}`,
        )
        .join(",") +
      "}";
    const reference = [];
    const order = ["main", "worker", "blood"];
    order.push(...order.splice(0, Number(process.env.ROTATE || 0) % 3));
    for (const kind of order) {
      const page = await browser.newPage();
      await page.route("https://bench.test/**", (route) => {
        const path = new URL(route.request().url()).pathname;
        const headers = {
          "Cross-Origin-Opener-Policy": "same-origin",
          "Cross-Origin-Embedder-Policy": "require-corp",
        };
        const [contentType, body] =
          path === "/data"
            ? ["application/json", data]
            : path === "/scan.wasm"
              ? ["application/wasm", wasm]
              : ["text/html", "<body></body>"];
        return route.fulfill({ headers, contentType, body });
      });
      await page.goto("https://bench.test/");
      await page.addScriptTag({ content: source });
      const result = await page.evaluate(
        async ({ source, kind, lang, queries }) => {
          const now = () => performance.now();
          const start = now();
          let call;
          if (kind === "worker") {
            const worker = new Worker(
              URL.createObjectURL(
                new Blob(
                  [
                    source,
                    `onmessage=async({data})=>{if(!data){await setup("main");postMessage(null)}else postMessage(runSearch(files,...data))}`,
                  ],
                  { type: "text/javascript" },
                ),
              ),
            );
            call = (data) =>
              new Promise((resolve, reject) => {
                worker.onerror = (e) => reject(Error(e.message));
                worker.onmessage = (e) => resolve(e.data);
                worker.postMessage(data);
              });
            await call(null);
          } else {
            await setup(kind);
            call = ([l, q]) => runSearch(files, l, q);
          }
          const ready = now() - start;
          const samples = queries.map(() => []),
            outputs = [];
          let first, delay;
          for (let pass = 0; pass < 18; pass++) {
            for (let j = 0; j < queries.length; j++) {
              const i = (j + pass) % queries.length;
              const tick =
                !pass && !j
                  ? new Promise((resolve) =>
                      setTimeout(() => resolve(now()), 0),
                    )
                  : null;
              const t = now();
              const hits = await call([lang, queries[i]]);
              const elapsed = now() - t;
              if (tick) delay = (await tick) - t;
              if (!pass) outputs[i] = JSON.stringify(hits);
              if (!pass && !j) first = elapsed;
              if (pass >= 3) samples[i].push(elapsed);
            }
          }
          window.gc();
          const memory = instance?.exports.memory.buffer.byteLength ?? 0;
          return { ready, first, samples, outputs, memory, delay };
        },
        { source, kind, lang, queries },
      );
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("HeapProfiler.collectGarbage");
      result.heap = (await cdp.send("Runtime.getHeapUsage")).usedSize;
      if (kind === "worker") {
        const root = await browser.newBrowserCDPSession();
        const target = (await root.send("Target.getTargets")).targetInfos.find(
          (t) => t.type === "worker",
        );
        const { sessionId } = await root.send("Target.attachToTarget", {
          targetId: target.targetId,
        });
        const request = async (method) => {
          const reply = new Promise((resolve) => {
            function receive(e) {
              const msg = JSON.parse(e.message);
              if (msg.id === 1) {
                root.off("Target.receivedMessageFromTarget", receive);
                resolve(msg);
              }
            }
            root.on("Target.receivedMessageFromTarget", receive);
          });
          await root.send("Target.sendMessageToTarget", {
            sessionId,
            message: JSON.stringify({ id: 1, method }),
          });
          return (await reply).result;
        };
        await request("HeapProfiler.collectGarbage");
        result.heap += (await request("Runtime.getHeapUsage")).usedSize;
        await root.detach();
      }
      await page.close();
      const counts = result.outputs.map((s, i) => {
        if (kind === order[0]) reference[i] = s;
        if (reference[i] !== s)
          throw Error(
            "mismatch " +
              kind +
              " " +
              queries[i] +
              " " +
              JSON.parse(reference[i]).totalMatches +
              " vs " +
              JSON.parse(s).totalMatches,
          );
        return JSON.parse(s).totalMatches;
      });
      delete result.outputs;
      const times = result.samples.flat().sort((a, b) => a - b);
      console.error(
        group,
        kind,
        counts.join(","),
        times[Math.floor(times.length / 2)],
        times[Math.ceil(times.length * 0.95) - 1],
        result.first,
        result.heap,
        result.memory,
        result.delay,
      );
      results.push({ group, kind, queries, counts, ...result });
    }
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify(results));

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = pathToFileURL(
        `${process.cwd()}/src/${specifier.slice(2)}.ts`,
      ).href;
      return nextResolve(target, context);
    }
    return nextResolve(specifier, context);
  },
});

const { createWasmScanner } = await import("../src/lib/seishoscan-wasm.ts");
const { planSearch, scanSearch } = await import(
  "../src/lib/scripture-search.ts"
);

const wasmBytes = readFileSync("public/wasm/seishoscan.wasm");
const { instance } = await WebAssembly.instantiate(wasmBytes);
const wasmScanner = createWasmScanner(instance);

const sampleFiles = {
  "kjv-nt": [
    [
      42,
      [
        [
          "In the beginning was the Word, and the Word was with God.",
          "For God so loved the world, that he gave his only begotten Son.",
          "Righteousness exalteth a nation, but love never faileth.",
          "",
        ],
      ],
    ],
  ],
  "ja-nt": [
    [
      42,
      [
        [
          [1, "太初に言あり、言は神と偕にあり"],
          [2, "神はその独子を賜ふほどに世を愛し給へり"],
          [3, "愛は寛容にして慈悲あり"],
        ],
      ],
    ],
  ],
  "nt-readings": [
    [
      42,
      [
        [
          [1, "はじめにことばあり、ことばはかみとともにあり"],
          [2, "かみはそのひとりごをたまふほどによをあいしたまへり"],
          [3, "あいはかんようにしてじひあり"],
        ],
      ],
    ],
  ],
};

test("seishoscan Blood WASM matches JS scanSearch across English and Japanese queries", () => {
  const cases = [
    {
      query: "Word",
      scope: "nt",
      searchJaEdition: "taisho",
      searchTranslation: "KJV",
    },
    {
      query: '"in the beginning"',
      scope: "nt",
      searchJaEdition: "taisho",
      searchTranslation: "KJV",
    },
    {
      query: "righteousn",
      scope: "nt",
      searchJaEdition: "taisho",
      searchTranslation: "KJV",
    },
    {
      query: "God world",
      scope: "nt",
      searchJaEdition: "taisho",
      searchTranslation: "KJV",
    },
    {
      query: "愛",
      scope: "nt",
      searchJaEdition: "taisho",
      searchTranslation: "KJV",
    },
    {
      query: "はじめ",
      scope: "nt",
      searchJaEdition: "taisho",
      searchTranslation: "KJV",
    },
    {
      query: "かみ ひとりご",
      scope: "nt",
      searchJaEdition: "taisho",
      searchTranslation: "KJV",
    },
  ];

  for (const options of cases) {
    const plan = planSearch(options);
    const jsResult = scanSearch(plan, sampleFiles, []);
    const wasmResult = scanSearch(plan, sampleFiles, [], wasmScanner);
    assert.deepEqual(
      wasmResult,
      jsResult,
      `Mismatch for query: ${options.query}`,
    );
    assert.ok(
      wasmResult.totalMatches > 0,
      `Expected matches for query: ${options.query}`,
    );
  }
});

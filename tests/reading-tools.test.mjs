import assert from "node:assert/strict";
import { test } from "node:test";
import {
  annotatedTokens,
  grammar,
  surface,
  wordContext,
} from "../src/lib/reading-tools.ts";

test("grammar annotation preserves the text and existing dictionary tokens", () => {
  const name = ["神", "神|かみ", "かみ"];
  for (const form of Object.keys(grammar)) {
    const original = [name, `${form}。`];
    const result = annotatedTokens(original);
    assert.equal(result[0], name);
    assert.equal(result[1][1], `grammar:${form}`);
    assert.equal(result.map(surface).join(""), original.map(surface).join(""));
  }
});

test("context hides repeated words while keeping a different reading of the same kanji", () => {
  const verse = {
    n: 1,
    t: [
      ["言", "言|ことば"],
      "は",
      ["言", "言|ことば"],
      "と",
      ["言", "言|い"],
      "ふ",
    ],
  };
  assert.deepEqual(wordContext(verse, "言|ことば"), {
    sentence: "言は言と言ふ",
    prompt: "＿＿は＿＿と言ふ",
  });
  assert.equal(wordContext(verse, "道|ことば"), undefined);
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseKjv } from "../scripts/parse-kjv.mjs";
import {
  bookNames,
  bookSlug,
  testamentFor,
  testaments,
} from "../src/lib/chapter.ts";

// KJV verse numbers retained without a separate BSB verse.
const omitted = new Set([
  "Matthew 17:21",
  "Matthew 18:11",
  "Matthew 23:14",
  "Mark 7:16",
  "Mark 9:44",
  "Mark 9:46",
  "Mark 11:26",
  "Mark 15:28",
  "Luke 17:36",
  "Luke 23:17",
  "John 5:4",
  "Acts 8:37",
  "Acts 15:34",
  "Acts 24:7",
  "Acts 28:29",
  "Romans 16:24",
]);
const read = (file) => JSON.parse(readFileSync(file, "utf8"));

function checkEdition(edition, count, glosses, label) {
  let next = 1;
  for (const verse of edition.paragraphs.flat()) {
    const where = `${label}:${verse.n} ${edition.id}`;
    assert.equal(verse.n, next, where);
    const end = verse.end ?? verse.n;
    assert(Number.isInteger(end) && end >= next && end <= count, where);
    assert(
      verse.tokens
        .map((t) => t.s)
        .join("")
        .trim(),
      where,
    );
    for (const token of verse.tokens) {
      assert.equal(typeof token.s, "string", where);
      if (token.g != null)
        assert(
          Object.hasOwn(glosses, token.g),
          `${where} missing gloss ${token.g}`,
        );
    }
    next = end + 1;
  }
  assert.equal(next, count + 1, `${label} ${edition.id} coverage`);
}

test("all Japanese ranges, glosses and English verses agree with the canonical numbering", () => {
  const counts = read("src/data/verse-counts.json");
  const bsb = read("data/bsb.json");
  assert.deepEqual(new Set(Object.keys(counts)), new Set(bookNames));
  assert.deepEqual(new Set(Object.keys(bsb)), new Set(bookNames.map(bookSlug)));
  let verses = 0,
    chapters = 0;
  for (const book of bookNames) {
    const slug = bookSlug(book);
    const data = read(`src/data/${slug}.json`);
    const kjv = parseKjv(readFileSync(`data/kjv-${slug}.txt`, "utf8"));
    for (const [key, g] of Object.entries(data.glosses)) {
      assert(
        ["note", "jmdict", "jmnedict"].includes(g.source) &&
          g.lemma.trim() &&
          g.senses.some((s) => s.trim()),
        `${book} invalid gloss ${key}`,
      );
    }
    const expected =
      testamentFor(book) === testaments[0]
        ? [["meiji", "1887"]]
        : [
            ["taisho", "1917"],
            ["meiji", "1880"],
          ];
    for (const length of [data.chapters.length, kjv.size, bsb[slug].length])
      assert.equal(length, counts[book].length, book);
    for (const [i, c] of data.chapters.entries()) {
      const label = `${book} ${i + 1}`;
      const count = counts[book][i];
      assert.equal(c.number, i + 1, label);
      assert.deepEqual(
        c.editions.map((e) => [e.id, e.year]),
        expected,
        label,
      );
      for (const edition of c.editions)
        checkEdition(edition, count, data.glosses, label);
      assert.deepEqual(c.kjv, kjv.get(c.number), label + " KJV source");
      assert.equal(c.kjv.length, count, label);
      assert.equal(bsb[slug][i].length, count, label);
      for (const [j, text] of bsb[slug][i].entries()) {
        const ref = `${label}:${j + 1}`;
        assert.equal(text.trim() === "", omitted.has(ref), ref + " BSB");
      }
      chapters++;
      verses += count;
    }
  }
  assert.deepEqual([bookNames.length, chapters, verses], [66, 1189, 31102]);
});

test("rejects duplicate chapters, gaps, overlapping ranges and unresolved glosses", () => {
  assert.throws(() => parseKjv("## 1\n1 A\n## 1\n1 B"), /out-of-order/);
  const row = { n: 1, end: 2, tokens: [{ s: "語", g: "key" }] };
  const check = (rows, glosses = { key: true }) =>
    checkEdition({ id: "meiji", paragraphs: [rows] }, 3, glosses, "John 1");
  assert.throws(() => check([row]), /coverage/);
  assert.throws(() => check([row, { ...row, n: 2 }]), /John 1/);
  assert.throws(() => check([row], {}), /missing gloss/);
});

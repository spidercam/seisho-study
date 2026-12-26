import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  buildSearchChapterTuple,
  compactGloss,
  extractEditionReadingVerses,
} from "../scripts/build-static-data.mjs";
import {
  currentPnpmPin,
  pinPackageManager,
  restorePnpmSpecifier,
  selectPnpm12,
} from "../scripts/resolve-pnpm-pin.mjs";
import {
  adjacentChapter,
  cacheChapterText,
  chapterHref,
  chapterPath,
  expandGloss,
  findMatchingJaVerse,
  getAlignedSecondaryVerses,
  normalizeForHighlight,
  normalizeJapaneseSearch,
  parseVerseReference,
  splitSearchTerms,
} from "../src/lib/chapter.ts";
import {
  formatInterval,
  isCardDue,
  previewIntervals,
  reviewCard,
} from "../src/lib/flashcards.ts";
import {
  formatVocabularyAnkiTsv,
  formatVocabularyCsv,
} from "../src/lib/study-export.ts";
import { alignVerseWords, englishLemmas } from "../src/lib/word-align.ts";

const root = path.resolve(import.meta.dirname, "..");

describe("resolve-pnpm-pin", () => {
  it("selects the newest stable pnpm 12.x at least 24 hours old", () => {
    const now = Date.parse("2026-12-10T12:00:00Z");
    const timeMap = {
      "11.9.0": "2026-11-01T00:00:00Z",
      "12.9.0": "2026-12-01T00:00:00Z",
      "12.10.0": "2026-12-08T00:00:00Z",
      "12.11.0-rc.1": "2026-12-08T00:00:00Z",
      "12.11.0": "2026-12-10T00:00:00Z", // younger than 24h
      "13.0.0": "2026-12-01T00:00:00Z",
    };
    assert.equal(selectPnpm12(timeMap, now), "12.10.0");
  });

  it("extracts and updates packageManager pins", () => {
    const sample = '{\n  "packageManager": "pnpm@12.26.0"\n}\n';
    assert.equal(currentPnpmPin(sample), "12.26.0");
    assert.equal(
      pinPackageManager(sample, "12.27.0"),
      '{\n  "packageManager": "pnpm@12.27.0"\n}\n',
    );
    assert.throws(() => pinPackageManager(sample, "12.27.0-beta.1"));
  });

  it("restores the mise.lock pnpm specifier to major 12", () => {
    const lock = [
      "[[tools.node]]",
      'specifiers = ["26"]',
      "",
      "[[tools.pnpm]]",
      'version = "12.27.0"',
      'specifiers = ["12.27.0"]',
      "",
    ].join("\n");
    const restored = restorePnpmSpecifier(lock);
    assert.match(
      restored,
      /\[\[tools\.pnpm\]\]\nversion = "12\.27\.0"\nspecifiers = \["12"\]/,
    );
  });
});

describe("chapter helpers", () => {
  it("navigates across book boundaries and formats chapter paths", () => {
    const verseCounts = JSON.parse(
      fs.readFileSync(path.join(root, "src/data/verse-counts.json"), "utf8"),
    );
    assert.equal(chapterHref("Genesis", 1, "meiji"), "/genesis/1/");
    assert.equal(chapterHref("John", 1, "meiji"), "/1/?ed=meiji");
    assert.equal(chapterPath("John", 3), "/3/");
    assert.equal(chapterPath("1 Corinthians", 13), "/1-corinthians/13/");

    assert.equal(
      adjacentChapter("Genesis", 1, verseCounts, "previous"),
      undefined,
    );
    assert.deepEqual(adjacentChapter("Genesis", 50, verseCounts, "next"), {
      book: "Exodus",
      chapter: 1,
    });
    assert.deepEqual(adjacentChapter("John", 1, verseCounts, "previous"), {
      book: "Luke",
      chapter: 24,
    });
    assert.deepEqual(adjacentChapter("John", 21, verseCounts, "next"), {
      book: "Acts",
      chapter: 1,
    });
    assert.equal(
      adjacentChapter("Revelation", 22, verseCounts, "next"),
      undefined,
    );
  });

  it("matches combined Japanese verses accurately during English search", () => {
    const jaVerses = [
      [1, "v1 text"],
      [2, "v2-4 combined text", 4],
      [5, "v5 text"],
    ];
    for (const verse of [2, 3, 4]) {
      assert.deepEqual(findMatchingJaVerse(jaVerses, verse), jaVerses[1]);
    }
    assert.deepEqual(findMatchingJaVerse(jaVerses, 5), jaVerses[2]);
  });

  it("aligns Taisho and Meiji verses across split and combined ranges", () => {
    // Primary split (1, 2) vs Secondary combined (1-2)
    const secondaryCombined = [
      { n: 1, end: 2, t: ["combined"] },
      { n: 3, t: ["v3"] },
    ];
    assert.deepEqual(
      getAlignedSecondaryVerses({ n: 1, t: ["p1"] }, secondaryCombined),
      { verses: [{ n: 1, end: 2, t: ["combined"] }] },
    );
    assert.deepEqual(
      getAlignedSecondaryVerses({ n: 2, t: ["p2"] }, secondaryCombined),
      { verses: [], continuedFrom: 1 },
    );
    assert.deepEqual(
      getAlignedSecondaryVerses({ n: 3, t: ["p3"] }, secondaryCombined),
      { verses: [{ n: 3, t: ["v3"] }] },
    );

    // Primary combined (5-6) vs Secondary split (5, 6)
    const secondarySplit = [
      { n: 5, t: ["s5"] },
      { n: 6, t: ["s6"] },
    ];
    assert.deepEqual(
      getAlignedSecondaryVerses({ n: 5, end: 6, t: ["p5-6"] }, secondarySplit),
      {
        verses: [
          { n: 5, t: ["s5"] },
          { n: 6, t: ["s6"] },
        ],
      },
    );
  });

  it("reuses normalized chapters without mixing editions or reading rules", () => {
    const surfaces = cacheChapterText(([, text]) =>
      normalizeForHighlight(text),
    );
    const readings = cacheChapterText(([, text]) =>
      normalizeJapaneseSearch(text),
    );
    const chapter = [[1, "ヨ ハネ", 2]];
    const first = surfaces(chapter);
    assert.deepEqual(first, ["よ はね"]);
    assert.equal(surfaces(chapter), first);
    assert.deepEqual(readings(chapter), ["よはね"]);
    assert.deepEqual(surfaces([[1, "ヨハネ傳"]]), ["よはね傳"]);
    assert.equal(chapter[0][1], "ヨ ハネ");
  });

  it("round-trips compactGloss and preserves combined verse end in search tuples", () => {
    const full = {
      lemma: "太初",
      reading: "はじめ",
      pos: "Noun",
      senses: ["beginning"],
      source: "jmdict",
      jisho: "太初",
      note: "Classical phrasing",
    };
    const compact = compactGloss(full);
    assert.deepEqual(expandGloss(compact), full);

    const [jaVerses, kjvTexts] = buildSearchChapterTuple({
      editions: [
        {
          paragraphs: [
            [
              { n: 1, tokens: [{ t: "text", s: "一" }] },
              { n: 2, end: 3, tokens: [{ t: "text", s: "二三" }] },
            ],
          ],
        },
      ],
      kjv: [
        { n: 1, text: "One" },
        { n: 2, text: "Two" },
        { n: 3, text: "Three" },
      ],
    });
    assert.deepEqual(jaVerses, [
      [1, "一"],
      [2, "二三", 3],
    ]);
    assert.deepEqual(kjvTexts, ["One", "Two", "Three"]);

    const readingVerses = extractEditionReadingVerses({
      paragraphs: [
        [
          {
            n: 1,
            tokens: [
              { t: "word", s: "太初", r: "はじめ", g: "太初|はじめ" },
              { t: "text", s: "に" },
              { t: "word", s: "言", r: "ことば", g: "言|ことば" },
              { t: "text", s: "あり" },
            ],
          },
        ],
      ],
    });
    assert.deepEqual(readingVerses, [[1, "はじめにことばあり"]]);
  });

  it("parses English, abbreviated, Japanese, and Meiji verse references accurately", () => {
    const verseCounts = JSON.parse(
      fs.readFileSync(path.join(root, "src/data/verse-counts.json"), "utf8"),
    );
    const japaneseNames = JSON.parse(
      fs.readFileSync(
        path.join(root, "src/data/japanese-book-names.json"),
        "utf8",
      ),
    );

    assert.deepEqual(
      parseVerseReference("John 3:16", verseCounts, japaneseNames),
      {
        book: "John",
        chapter: 3,
        verse: 16,
      },
    );
    assert.deepEqual(
      parseVerseReference("rom 8:28", verseCounts, japaneseNames),
      {
        book: "Romans",
        chapter: 8,
        verse: 28,
      },
    );
    assert.deepEqual(
      parseVerseReference("1 Cor 13", verseCounts, japaneseNames),
      {
        book: "1 Corinthians",
        chapter: 13,
      },
    );
    assert.deepEqual(
      parseVerseReference("創世記 1:1", verseCounts, japaneseNames),
      { book: "Genesis", chapter: 1, verse: 1 },
    );
    assert.deepEqual(
      parseVerseReference("ヨハネ３：１６", verseCounts, japaneseNames),
      { book: "John", chapter: 3, verse: 16 },
    );
    assert.deepEqual(
      parseVerseReference("約翰傳 1:1", verseCounts, japaneseNames),
      { book: "John", chapter: 1, verse: 1 },
    );
    assert.equal(
      parseVerseReference("John 99:1", verseCounts, japaneseNames),
      null,
    );
    assert.equal(
      parseVerseReference("John 1:999", verseCounts, japaneseNames),
      null,
    );
    assert.equal(
      parseVerseReference("in the beginning", verseCounts, japaneseNames),
      null,
    );

    assert.deepEqual(splitSearchTerms("  god　love  "), ["god", "love"]);
  });

  it("formats saved vocabulary cleanly as CSV and Anki TSV", () => {
    const sample = [
      {
        key: "太初|はじめ",
        lemma: "太初",
        reading: "はじめ",
        pos: "Noun",
        senses: ["beginning", 'first, "origin"'],
        source: "jmdict",
        note: "Classical\nusage",
        book: "John",
        chapter: 1,
        verse: 1,
        savedAt: 1,
      },
    ];
    const csv = formatVocabularyCsv(sample);
    assert.match(
      csv,
      /^Lemma,Reading,Part of Speech,Meanings,Note,Reference,Source\n/,
    );
    assert.match(csv, /"beginning; first, ""origin"""/);
    assert.match(csv, /John 1:1/);

    const tsv = formatVocabularyAnkiTsv(sample);
    const cols = tsv.split("\t");
    assert.equal(cols.length, 3);
    assert.equal(cols[0], "太初 (はじめ)");
    assert.match(
      cols[1],
      /\[Noun\] beginning; first, "origin"<br>Note: Classical<br>usage<br>Ref: John 1:1/,
    );
    assert.equal(cols[2], "seisho-study john");
  });

  it("schedules spaced-repetition flashcards accurately across ratings", () => {
    const now = Date.parse("2026-12-20T12:00:00Z");
    assert.equal(isCardDue(undefined, now), true);

    const good1 = reviewCard(undefined, "good", now);
    assert.equal(good1.reps, 1);
    assert.equal(good1.intervalDays, 1);
    assert.equal(isCardDue(good1, now), false);
    assert.equal(isCardDue(good1, good1.dueAt), true);

    const good2 = reviewCard(good1, "good", good1.dueAt);
    assert.equal(good2.reps, 2);
    assert.equal(good2.intervalDays, 6);

    const again = reviewCard(good2, "again", good2.dueAt);
    assert.equal(again.reps, 0);
    assert.equal(again.intervalDays, 0);
    assert.ok(again.ease < good2.ease);

    const easy = reviewCard(undefined, "easy", now);
    assert.equal(easy.intervalDays, 4);
    assert.ok(easy.ease > 2.5);

    assert.equal(formatInterval(0), "10m");
    assert.equal(formatInterval(1), "1d");
    assert.equal(formatInterval(60), "2mo");

    const previews = previewIntervals(undefined, now);
    assert.deepEqual(previews, {
      again: "10m",
      hard: "1d",
      good: "1d",
      easy: "4d",
    });
  });
});

describe("word-align", () => {
  const mkGloss = (lemma, senses, pos = "noun") => ({
    lemma,
    reading: lemma,
    pos,
    senses,
    source: "jmdict",
    jisho: lemma,
    note: "",
  });

  it("lemmatizes regular, irregular, and archaic KJV verb forms", () => {
    assert.ok(englishLemmas("shineth").includes("shine"));
    assert.ok(englishLemmas("cometh").includes("come"));
    assert.ok(englishLemmas("saith").includes("say"));
    assert.ok(englishLemmas("created").includes("create"));
    assert.ok(englishLemmas("men").includes("man"));
    assert.ok(englishLemmas("God's").includes("god"));
  });

  it("matches multi-word senses, Biblical synonyms, and avoids meta-word false positives", () => {
    const tokens = [
      ["天地", "天地"],
      ["創造", "創造"],
      ["給", "給|たま"],
      ["由", "由|より"],
      ["ヱホバ", "ヱホバ"],
      ["乏", "乏"],
    ];
    const glosses = {
      天地: mkGloss("天地", ["heaven and earth"]),
      創造: mkGloss("創造", ["creation, to create"]),
      "給|たま": mkGloss("給う", ["to do, as an honorific", "to give"], "verb"),
      "由|より": mkGloss(
        "因る",
        ["to be due to", "by means of", "because of"],
        "verb",
      ),
      ヱホバ: mkGloss("ヱホバ", [
        "Jehovah, the divine name usually rendered LORD in the KJV",
      ]),
      乏: mkGloss("乏", ["be in need"]),
    };
    const aligned = alignVerseWords(
      tokens,
      [
        "Through the LORD the heavens and the earth were created as an honorific, and I shall not want.",
      ],
      glosses,
    );
    const wordsByIndex = new Map(
      aligned.verses[0]
        .filter((seg) => seg.kind === "word")
        .map((seg) => [seg.index, seg.text]),
    );
    const matchedWords = (key) =>
      [...(aligned.jaToEn.get(key) ?? [])].map((idx) => wordsByIndex.get(idx));

    assert.deepEqual(matchedWords("天地"), ["heavens", "earth"]);
    assert.deepEqual(matchedWords("創造"), ["created"]);
    assert.deepEqual(matchedWords("ヱホバ"), ["LORD"]);
    assert.deepEqual(matchedWords("乏"), ["want"]);
    assert.deepEqual(matchedWords("由|より"), ["Through"]);
    // Honorific meta-clause must not match "as", "an", "honorific", or "were"
    assert.deepEqual(matchedWords("給|たま"), []);
  });
});

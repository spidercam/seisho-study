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
  bookNames,
  bookSlug,
  bookTitle,
  cacheChapterText,
  chapterHref,
  chapterPath,
  expandGloss,
  findMatchingJaVerse,
  getAlignedSecondaryVerses,
  isClickable,
  meijiBookNames,
  normalizeForHighlight,
  normalizeJapaneseSearch,
  parseVerseReference,
  splitSearchTerms,
  testamentFor,
  testaments,
  toCompactEdition,
  verseHash,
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
  it("formats book titles and slugs across Old and New Testaments", () => {
    assert.equal(bookNames.length, 66);
    assert.equal(bookTitle("Genesis"), "Book of Genesis");
    assert.equal(bookTitle("1 Samuel"), "First Book of Samuel");
    assert.equal(bookTitle("John"), "Gospel of John");
    assert.equal(bookTitle("Acts"), "Acts of the Apostles");
    assert.equal(bookTitle("Romans"), "Epistle to the Romans");
    assert.equal(
      bookTitle("1 Corinthians"),
      "First Epistle to the Corinthians",
    );
    assert.equal(bookTitle("2 Timothy"), "Second Epistle to Timothy");
    assert.equal(bookTitle("3 John"), "Third Epistle of John");
    assert.equal(bookTitle("Revelation"), "Revelation of John");

    assert.equal(bookSlug("Song of Solomon"), "song-of-solomon");
    assert.equal(bookSlug("1 Corinthians"), "1-corinthians");
    assert.equal(bookSlug("2 Thessalonians"), "2-thessalonians");
  });

  it("identifies clickable tokens", () => {
    assert.equal(isClickable({ t: "text", s: "を" }), false);
    assert.equal(
      isClickable({ t: "word", s: "神", r: "かみ", g: "神|かみ" }),
      true,
    );
    assert.equal(
      isClickable({ t: "name", s: "イエス", g: "name|イエス" }),
      true,
    );
  });

  it("navigates across book boundaries and formats chapter paths", () => {
    const verseCounts = JSON.parse(
      fs.readFileSync(path.join(root, "src/data/verse-counts.json"), "utf8"),
    );
    assert.equal(chapterPath("John", 1), "/1/");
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

  it("compacts editions and expands compact glosses cleanly", () => {
    const compact = toCompactEdition({
      id: "taisho",
      label: "大正改訳",
      year: "1917",
      book: "ヨハネ傳福音書",
      paragraphs: [
        [
          {
            n: 1,
            tokens: [
              { t: "word", s: "太初", r: "はじめ", g: "太初|はじめ" },
              { t: "text", s: "に" },
              { t: "name", s: "イエス", g: "name|イエス" },
            ],
          },
        ],
      ],
    });
    assert.deepEqual(compact.paragraphs[0][0].t, [
      ["太初", "太初|はじめ", "はじめ"],
      "に",
      ["イエス", "name|イエス"],
    ]);

    assert.deepEqual(
      expandGloss({ l: "イエス", p: "name", s: ["Jesus"], src: "jmnedict" }),
      {
        lemma: "イエス",
        reading: "イエス",
        pos: "name",
        senses: ["Jesus"],
        source: "jmnedict",
        jisho: "イエス",
        note: "",
      },
    );
  });

  it("formats chapterHref without leaking ?ed=meiji onto Old Testament links", () => {
    assert.equal(chapterHref("Genesis", 1, "meiji"), "/genesis/1/");
    assert.equal(chapterHref("Malachi", 4, "meiji"), "/malachi/4/");
    assert.equal(chapterHref("John", 1), "/1/");
    assert.equal(chapterHref("John", 1, "meiji"), "/1/?ed=meiji");
    assert.equal(chapterHref("John", 3, "meiji"), "/3/?ed=meiji");
    assert.equal(chapterHref("Mark", 16, "meiji"), "/mark/16/?ed=meiji");
    assert.equal(chapterHref("Mark", 16), "/mark/16/");
    assert.equal(verseHash(1), "");
    assert.equal(verseHash(16), "#v16");
  });

  it("matches combined Japanese verses accurately during English search", () => {
    const jaVerses = [
      [1, "v1 text"],
      [2, "v2-4 combined text", 4],
      [5, "v5 text"],
    ];
    assert.deepEqual(findMatchingJaVerse(jaVerses, 1), [1, "v1 text"]);
    assert.deepEqual(findMatchingJaVerse(jaVerses, 2), [
      2,
      "v2-4 combined text",
      4,
    ]);
    assert.deepEqual(findMatchingJaVerse(jaVerses, 3), [
      2,
      "v2-4 combined text",
      4,
    ]);
    assert.deepEqual(findMatchingJaVerse(jaVerses, 4), [
      2,
      "v2-4 combined text",
      4,
    ]);
    assert.deepEqual(findMatchingJaVerse(jaVerses, 5), [5, "v5 text"]);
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

  it("normalizes Japanese katakana/hiragana and provides Meiji NT book titles", () => {
    assert.equal(normalizeJapaneseSearch("ヨハネ傳福音書"), "よはね傳福音書");
    assert.equal(normalizeJapaneseSearch("1 Cor."), "1cor");
    assert.equal(testaments[1].books.length, 27);
    for (const book of testaments[1].books) {
      assert.ok(meijiBookNames[book], `Missing Meiji title for ${book}`);
    }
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
    assert.deepEqual(compact, {
      l: "太初",
      r: "はじめ",
      p: "Noun",
      s: ["beginning"],
      src: "jmdict",
      n: "Classical phrasing",
    });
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

  it("keeps Service Worker offline safeguards, pinned cache, and cache version hook intact", () => {
    const sw = fs.readFileSync(path.join(root, "public/sw.js"), "utf8");
    assert.match(sw, /importScripts\("\.\/sw-version\.js"\)/);
    assert.match(sw, /PINNED_CACHE = "seisho-study-pinned-v1"/);
    assert.match(sw, /key !== PINNED_CACHE/);
    assert.match(sw, /event\.waitUntil\(networkPromise\)/);
    assert.match(sw, /ignoreSearch:\s*true/);
    assert.match(sw, /status:\s*503/);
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
    assert.equal(normalizeForHighlight("ハジメに"), "はじめに");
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
    assert.equal(formatInterval(6), "6d");
    assert.equal(formatInterval(60), "2mo");

    const previews = previewIntervals(undefined, now);
    assert.deepEqual(previews, {
      again: "10m",
      hard: "1d",
      good: "1d",
      easy: "4d",
    });
  });

  it("keeps PREFERENCE_INIT_SCRIPT in layout.tsx synced with use-reading-preferences.ts keys", () => {
    const layout = fs.readFileSync(
      path.join(root, "src/app/layout.tsx"),
      "utf8",
    );
    const hook = fs.readFileSync(
      path.join(root, "src/hooks/use-reading-preferences.ts"),
      "utf8",
    );
    const keys = [
      ...hook.matchAll(/const \w+_KEY = "(seisho-study-[^"]+)";/g),
    ].map((match) => match[1]);
    assert.ok(keys.length >= 6, "Expected preference keys in hook");
    for (const key of keys) {
      assert.ok(
        layout.includes(key),
        `PREFERENCE_INIT_SCRIPT in layout.tsx is missing storage key ${key}`,
      );
    }
  });

  it("does not claim furigana in Old Testament chapter metadata", () => {
    const chapterPage = fs.readFileSync(
      path.join(root, "src/components/chapter-page.tsx"),
      "utf8",
    );
    assert.match(
      chapterPage,
      /isNewTestament\s*\?\s*"with furigana and dictionary glosses"\s*:\s*"with dictionary glosses"/,
    );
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

  it("aligns Japanese tokens bidirectionally with KJV and BSB words", () => {
    const tokens = [
      ["太初", "太初|はじめ", "はじめ"],
      "に",
      ["言", "言|ことば", "ことば"],
      "あり、",
      ["言", "言|ことば", "ことば"],
      "は",
      ["神", "神|かみ", "かみ"],
      "と",
      ["偕", "偕|とも", "とも"],
      "にあり、",
      ["言", "言|ことば", "ことば"],
      "は",
      ["神", "神|かみ", "かみ"],
      "なり。",
    ];
    const glosses = {
      "太初|はじめ": mkGloss("太初", ["the beginning"]),
      "言|ことば": mkGloss("言", ["word", "the Word"]),
      "神|かみ": mkGloss("神", ["God"]),
      "偕|とも": mkGloss("偕", ["together"], "adverb"),
    };
    const aligned = alignVerseWords(
      tokens,
      [
        "In the beginning was the Word, and the Word was with God, and the Word was God.",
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

    assert.deepEqual(matchedWords("太初|はじめ"), ["beginning"]);
    assert.deepEqual(matchedWords("言|ことば"), ["Word", "Word", "Word"]);
    assert.deepEqual(matchedWords("神|かみ"), ["God", "God"]);
    assert.deepEqual(matchedWords("偕|とも"), ["with"]);

    // Reverse direction: hovering any "God" highlights "神|かみ"
    for (const idx of aligned.jaToEn.get("神|かみ")) {
      assert.deepEqual([...(aligned.enToJa.get(idx) ?? [])], ["神|かみ"]);
    }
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

describe("generated scripture data integrity", () => {
  it("keeps all 66 books and 1,189 chapters aligned with valid gloss references", () => {
    const titles = JSON.parse(
      fs.readFileSync(
        path.join(root, "src/data/japanese-book-names.json"),
        "utf8",
      ),
    );
    let totalChapters = 0;
    for (const name of bookNames) {
      const slug = bookSlug(name);
      const dataPath = path.join(root, "src/data", `${slug}.json`);
      assert.ok(fs.existsSync(dataPath), `Missing data file for ${name}`);
      const book = JSON.parse(fs.readFileSync(dataPath, "utf8"));
      assert.equal(titles[name], book.chapters[0].editions[0].book, name);
      totalChapters += book.chapters.length;
      const isOldTestament = testamentFor(name) === testaments[0];
      const expectedEditions = isOldTestament ? ["meiji"] : ["taisho", "meiji"];

      book.chapters.forEach((chapter, index) => {
        assert.equal(chapter.number, index + 1, `${name} chapter numbering`);
        const kjvCount = chapter.kjv.length;
        assert.ok(kjvCount > 0, `${name} ${chapter.number} has KJV verses`);
        assert.deepEqual(
          chapter.editions.map((ed) => ed.id),
          expectedEditions,
          `${name} ${chapter.number} editions`,
        );

        for (const edition of chapter.editions) {
          const verses = edition.paragraphs.flat();
          const covered = verses.reduce(
            (sum, v) => sum + ((v.end ?? v.n) - v.n + 1),
            0,
          );
          assert.equal(
            covered,
            kjvCount,
            `${name} ${chapter.number} (${edition.id}) verse coverage`,
          );

          for (const verse of verses) {
            for (const token of verse.tokens) {
              if (token.t !== "text") {
                const gloss = book.glosses[token.g];
                assert.ok(
                  gloss,
                  `Missing gloss ${token.g} in ${name} ${chapter.number}:${verse.n}`,
                );
                assert.ok(
                  gloss.senses.length > 0,
                  `Empty senses for ${token.g} in ${name}`,
                );
              }
            }
          }
        }
      });
    }
    assert.equal(totalChapters, 1189);

    const verseCountsPath = path.join(root, "src/data/verse-counts.json");
    assert.ok(
      fs.existsSync(verseCountsPath),
      "Missing src/data/verse-counts.json",
    );
    const verseCounts = JSON.parse(fs.readFileSync(verseCountsPath, "utf8"));
    assert.equal(Object.keys(verseCounts).length, 66);
    assert.equal(
      Object.values(verseCounts).reduce(
        (sum, chapters) => sum + chapters.length,
        0,
      ),
      1189,
    );
  });
});

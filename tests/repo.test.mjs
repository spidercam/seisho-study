import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import { selectPnpm12 } from "../.github/scripts/pnpm-release.mjs";
import {
  buildSearchChapterTuple,
  compactGloss,
  extractEditionReadingVerses,
} from "../scripts/build-static-data.mjs";
import {
  currentPnpmPin,
  pinPackageManager,
  restorePnpmSpecifier,
} from "../scripts/resolve-pnpm-pin.mjs";
import {
  adjacentChapter,
  cacheChapterText,
  chapterHref,
  chapterPath,
  expandGloss,
  findMatchingJaVerse,
  matchEnglishVerse,
  normalizeForHighlight,
  normalizeJapaneseSearch,
  parseEnglishSearchQuery,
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
    const versions = Object.fromEntries(
      Object.keys(timeMap).map((v) => [v, {}]),
    );
    versions["12.12.0"] = { deprecated: "Retired" };
    timeMap["12.12.0"] = "2026-12-08T00:00:00Z";
    timeMap["12.13.0"] = "2026-12-08T00:00:00Z"; // unpublished
    assert.equal(selectPnpm12({ time: timeMap, versions }, now), "12.10.0");
    assert.equal(selectPnpm12({ time: timeMap, versions: {} }, now), null);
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
    assert.deepEqual(surfaces([[1, "ヨハネ傳"]]), ["よはね伝"]);
    assert.equal(chapter[0][1], "ヨ ハネ");
  });

  it("normalizes kyūjitai, historical kana, and full-width ASCII 1-to-1", () => {
    const samples = [
      ["天國に來る聖靈の聲", "天国に来る聖霊の声"],
      ["惡を斷ち實を結ぶ", "悪を断ち実を結ぶ"],
      ["禱と證と傳道と默示", "祈と証と伝道と黙示"],
      ["ゐる・ゑひ", "いる・えひ"],
      ["Ｊｏｈｎ　３：１６", "john　3:16"],
    ];
    for (const [input, expectedHighlight] of samples) {
      const highlighted = normalizeForHighlight(input);
      assert.equal(highlighted, expectedHighlight);
      // 1-to-1 normalization must preserve string length for highlight indexing
      assert.equal(highlighted.length, input.length);
    }
    assert.equal(
      normalizeJapaneseSearch("天國に來る聖靈の聲"),
      normalizeJapaneseSearch("天国に来る聖霊の声"),
    );
    assert.equal(
      normalizeJapaneseSearch("ヨハネの默示録"),
      normalizeJapaneseSearch("よはねの黙示録"),
    );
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

    // OT reading extraction falls back to glosses when token.r is absent
    const otReadingVerses = extractEditionReadingVerses(
      {
        paragraphs: [
          [
            {
              n: 1,
              tokens: [
                { t: "word", s: "元始", g: "元始" },
                { t: "text", s: "に" },
                { t: "word", s: "神", g: "神" },
              ],
            },
          ],
        ],
      },
      {
        元始: { reading: "はじめ" },
        神: { reading: "かみ" },
      },
    );
    assert.deepEqual(otReadingVerses, [[1, "はじめにかみ"]]);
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

    // Modern / shinjitai Japanese aliases
    assert.deepEqual(
      parseVerseReference("マタイ伝 5:3", verseCounts, japaneseNames),
      { book: "Matthew", chapter: 5, verse: 3 },
    );
    assert.deepEqual(
      parseVerseReference("マタイによる福音書 5:3", verseCounts, japaneseNames),
      { book: "Matthew", chapter: 5, verse: 3 },
    );
    assert.deepEqual(
      parseVerseReference("ヨハネの黙示録 21:1", verseCounts, japaneseNames),
      { book: "Revelation", chapter: 21, verse: 1 },
    );
    assert.deepEqual(
      parseVerseReference("ローマ人への手紙 8:28", verseCounts, japaneseNames),
      { book: "Romans", chapter: 8, verse: 28 },
    );
    assert.deepEqual(
      parseVerseReference("コリント前書 13:4", verseCounts, japaneseNames),
      { book: "1 Corinthians", chapter: 13, verse: 4 },
    );
    assert.deepEqual(
      parseVerseReference("ペテロ後書 1:2", verseCounts, japaneseNames),
      { book: "2 Peter", chapter: 1, verse: 2 },
    );

    // Japanese 章/節/篇 notation
    assert.deepEqual(
      parseVerseReference("創世記1章1節", verseCounts, japaneseNames),
      { book: "Genesis", chapter: 1, verse: 1 },
    );
    assert.deepEqual(
      parseVerseReference("ヨハネ3章16節", verseCounts, japaneseNames),
      { book: "John", chapter: 3, verse: 16 },
    );
    assert.deepEqual(
      parseVerseReference("詩篇23篇", verseCounts, japaneseNames),
      { book: "Psalms", chapter: 23 },
    );
    assert.deepEqual(
      parseVerseReference("創世記第1章1節", verseCounts, japaneseNames),
      { book: "Genesis", chapter: 1, verse: 1 },
    );

    // Verse ranges -> navigate to starting verse
    assert.deepEqual(
      parseVerseReference("John 3:16-17", verseCounts, japaneseNames),
      { book: "John", chapter: 3, verse: 16 },
    );
    assert.deepEqual(
      parseVerseReference("John 3:16–18", verseCounts, japaneseNames),
      { book: "John", chapter: 3, verse: 16 },
    );
    assert.deepEqual(
      parseVerseReference("ヨハネ3章16-17節", verseCounts, japaneseNames),
      { book: "John", chapter: 3, verse: 16 },
    );

    // Single-chapter books
    assert.deepEqual(
      parseVerseReference("Jude 4", verseCounts, japaneseNames),
      { book: "Jude", chapter: 1, verse: 4 },
    );
    assert.deepEqual(
      parseVerseReference("Philemon 6", verseCounts, japaneseNames),
      { book: "Philemon", chapter: 1, verse: 6 },
    );
    assert.deepEqual(
      parseVerseReference("Obadiah 3", verseCounts, japaneseNames),
      { book: "Obadiah", chapter: 1, verse: 3 },
    );
    assert.deepEqual(
      parseVerseReference("2 John 5", verseCounts, japaneseNames),
      { book: "2 John", chapter: 1, verse: 5 },
    );
    assert.deepEqual(
      parseVerseReference("3 John 4", verseCounts, japaneseNames),
      { book: "3 John", chapter: 1, verse: 4 },
    );
    assert.deepEqual(
      parseVerseReference("Jude 4-6", verseCounts, japaneseNames),
      { book: "Jude", chapter: 1, verse: 4 },
    );
    assert.equal(
      parseVerseReference("Jude 99", verseCounts, japaneseNames),
      null,
    );

    assert.deepEqual(splitSearchTerms("  god　love  "), ["god", "love"]);
  });

  it("matches English whole words and quoted phrases accurately", () => {
    const sinQuery = parseEnglishSearchQuery("sin");
    assert.equal(matchEnglishVerse("for all have sinned", sinQuery), 1);
    assert.equal(
      matchEnglishVerse("and thou shalt be a blessing", sinQuery),
      1,
    );
    assert.equal(matchEnglishVerse("the wages of sin is death", sinQuery), 2);
    assert.equal(matchEnglishVerse("in the beginning god", sinQuery), 0);

    const sonQuery = parseEnglishSearchQuery("son");
    assert.equal(matchEnglishVerse("respect of persons", sonQuery), 1);
    assert.equal(matchEnglishVerse("in his season", sonQuery), 1);
    assert.equal(
      matchEnglishVerse("he gave his only begotten son,", sonQuery),
      2,
    );

    const phraseQuery = parseEnglishSearchQuery('"in the beginning" god');
    assert.deepEqual(phraseQuery.phrases, ["in the beginning"]);
    assert.deepEqual(phraseQuery.words, ["god"]);
    assert.deepEqual(phraseQuery.highlightTerms, ["in the beginning", "god"]);
    assert.equal(
      matchEnglishVerse(
        "in the beginning god created the heaven and the earth.",
        phraseQuery,
      ),
      2,
    );
    assert.equal(
      matchEnglishVerse(
        "in the beginning was the word, and the word was with god.",
        phraseQuery,
      ),
      2,
    );
    assert.equal(matchEnglishVerse("beginning in the god", phraseQuery), 0);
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

    const formulaCsv = formatVocabularyCsv([
      {
        ...sample[0],
        lemma: "=SUM(A1:A2)",
        reading: "+1+1",
        pos: "-cmd",
        senses: ["@risk"],
        note: "\tformula, with comma",
      },
    ]);
    assert.match(
      formulaCsv,
      /\n'=SUM\(A1:A2\),'\+1\+1,'-cmd,'@risk,"'\tformula, with comma",John 1:1,jmdict$/,
    );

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

  it("includes flashcard context and edition assets in offline book URLs", async () => {
    registerHooks({
      resolve(specifier, context, nextResolve) {
        if (specifier.startsWith("@/")) {
          const target = pathToFileURL(
            path.join(root, "src", `${specifier.slice(2)}.ts`),
          ).href;
          return nextResolve(target, context);
        }
        return nextResolve(specifier, context);
      },
    });
    const { buildBookOfflineUrls } = await import("../src/lib/offline.ts");
    const judeUrls = buildBookOfflineUrls("Jude", 1);
    assert.deepEqual(judeUrls, [
      "/data/b/jude.json",
      "/jude/1/",
      "/data/g/jude/1.json",
      "/data/context/jude/1.json",
      "/data/m/jude/1.json",
    ]);

    const obadiahUrls = buildBookOfflineUrls("Obadiah", 1);
    assert.deepEqual(obadiahUrls, [
      "/data/b/obadiah.json",
      "/obadiah/1/",
      "/data/g/obadiah/1.json",
      "/data/context/obadiah/1.json",
    ]);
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

import assert from "node:assert/strict";
import { test } from "node:test";
import { loadKougoTokenizer } from "../scripts/kougo-furigana.mjs";
import { parseKougo, tokenizeKougoText } from "../scripts/prepare-kougo.mjs";
import { bookNames } from "../src/lib/chapter.ts";

test("maps the Kōgo numbering exceptions without downloading scripture", () => {
  // One verse per book is enough outside the numbering exceptions.
  const counts = Object.fromEntries(bookNames.map((name) => [name, [1]]));
  counts.Psalms = Array(49).fill(1);
  counts.Numbers = [...Array(14).fill(1), 5];
  counts["2 Corinthians"] = [...Array(12).fill(1), 14];
  counts["3 John"] = [14];
  counts.Revelation = [...Array(11).fill(1), 17];
  const lines = [];
  for (const [index, book] of bookNames.entries()) {
    counts[book].forEach((count, i) => {
      const chapter = i + 1;
      const row = (ref) =>
        lines.push(["KG1955", index + 1, book, ref, `text ${ref}`].join("\t"));
      if (book === "Psalms" && [24, 25, 47, 48, 49].includes(chapter)) {
        row(
          chapter === 49
            ? "49.0"
            : `${[25, 48].includes(chapter) ? chapter - 1 : chapter}:0`,
        );
      }
      if (book === "2 Corinthians" && chapter === 13) count--;
      if (book === "3 John" || (book === "Revelation" && chapter === 12))
        count++;
      for (let n = 1; n <= count; n++) {
        if (book === "Numbers" && chapter === 15 && n === 4) {
          row("15:4,5");
          n++;
        } else row(`${chapter}:${n}`);
      }
    });
  }
  const books = parseKougo(lines.join("\r\n"), counts);
  assert.equal(Object.keys(books).length, 66);
  assert.equal(books.Numbers[15].paragraphs[0][3].end, 5);
  assert.equal(books.Psalms[25].heading, "text 24:0");
  assert.equal(books.Psalms[48].heading, "text 47:0");
  assert.equal(books.Psalms[49].heading, "text 49.0");
  const cor = books["2 Corinthians"][13].paragraphs[0];
  assert.equal(cor.at(-2).end, 13);
  assert.deepEqual(cor.at(-1), { n: 14, t: ["text 13:13"] });
  assert.deepEqual(books["3 John"][1].paragraphs[0].at(-1).t, [
    "text 1:14",
    "text 1:15",
  ]);
  assert.deepEqual(books.Revelation[12].paragraphs[0].at(-1).t, [
    "text 12:17",
    "text 12:18",
  ]);
  // Drop both source rows that form Revelation 12:17.
  assert.throws(
    () => parseKougo(lines.slice(0, -2).join("\n"), counts),
    /Incomplete Kōgo chapter/,
  );
});

test("tokenizes Kōgo verses with longest-match glosses and book priority", () => {
  const globalDict = new Map([
    [
      "神",
      {
        lemma: "神",
        reading: "かみ",
        pos: "noun",
        senses: ["God"],
        source: "jmdict",
        jisho: "神",
        note: "",
      },
    ],
    [
      "言",
      {
        lemma: "言葉",
        reading: "ことば",
        pos: "noun",
        senses: ["speech"],
        source: "jmdict",
        jisho: "言葉",
        note: "",
      },
    ],
  ]);
  const bookDicts = new Map([
    [
      "John",
      new Map([
        [
          "言",
          {
            lemma: "言",
            reading: "ことば",
            pos: "noun",
            senses: ["word", "the Word"],
            source: "jmdict",
            jisho: "言葉",
            note: "",
          },
        ],
      ]),
    ],
  ]);
  const glossIndex = {
    globalDict,
    bookDicts,
    pattern: /神|言/gu,
  };
  const chapterGlosses = {};
  const tokens = tokenizeKougoText(
    "初めに言は神と共にあった。",
    "John",
    glossIndex,
    chapterGlosses,
  );
  assert.deepEqual(tokens, [
    "初めに",
    ["言", "言"],
    "は",
    ["神", "神"],
    "と共にあった。",
  ]);
  assert.deepEqual(chapterGlosses.言.s, ["word", "the Word"]);
  assert.deepEqual(chapterGlosses.神.s, ["God"]);
});

test("Kōgo ruby follows the verse while preserving text and gloss keys", async () => {
  const tokenizer = await loadKougoTokenizer();
  const entries = {
    初: "はじめ",
    言: "ことば",
    神: "かみ",
    主: "しゅ",
    自: "みずから",
    分: "わかつ",
    見: "みる",
    下: "した",
    イエス: "イエス",
    聖所: "せいじょ",
    計: "はかる",
    画: "え",
    取: "とる",
    出: "でる",
  };
  const globalDict = new Map(
    Object.entries(entries).map(([lemma, reading]) => [
      lemma,
      { lemma, reading, senses: [], pos: "noun", source: "jmdict" },
    ]),
  );
  const index = {
    globalDict,
    pattern: new RegExp([...globalDict.keys()].join("|"), "gu"),
    tokenizer,
  };
  const text =
    "初めに言があった。神は言われた。主イエスは自分で見て下さった。聖所の計画を取り出した。";
  const glosses = {};
  const tokens = tokenizeKougoText(text, "John", index, glosses);
  assert.equal(
    tokens.map((t) => (typeof t === "string" ? t : t[0])).join(""),
    text,
  );
  assert.deepEqual(tokens.filter(Array.isArray), [
    ["初", "初", "はじ"],
    ["言", "言", "ことば"],
    ["神", "神", "かみ"],
    ["言", "言", "い"],
    ["主", "主", "しゅ"],
    ["イエス", "イエス"],
    ["自", "自", "じ"],
    ["分", "分", "ぶん"],
    ["見", "見", "み"],
    ["下", "下", "くだ"],
    ["聖所", "聖所", "せいじょ"],
    ["計", "計", "けい"],
    ["画", "画", "かく"],
    ["取", "取", "と"],
    ["出", "出", "だ"],
  ]);
  assert.equal(glosses.言.r, "ことば");
});

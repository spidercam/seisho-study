import fs from "node:fs";
import path from "node:path";
import { rows } from "../data/gloss-table.mjs";

const root = path.resolve(import.meta.dirname, "..");
const mark = JSON.parse(
  fs.readFileSync(path.join(root, "data/mark-glosses.json"), "utf8"),
);

const additions = JSON.parse(
  fs.readFileSync(path.join(root, "data/matthew-luke-glosses.json"), "utf8"),
);

const glosses = {};
for (const row of rows) {
  for (const key of row.keys) {
    if (glosses[key]) throw new Error(`Duplicate gloss key: ${key}`);
    glosses[key] = {
      lemma: row.lemma,
      reading: row.reading,
      pos: row.pos,
      senses: row.senses,
      source: row.source,
      jisho: row.jisho,
      note: row.note,
    };
  }
}

const MODERN = {
  すなはち: "すなわち",
  よろづのもの: "よろずのもの",
  つかは: "つかわ",
  いへ: "いえ",
  ちすぢ: "ちすじ",
  じやうよく: "じょうよく",
  くはへ: "くわえ",
  つたは: "つたわ",
  よげんしや: "よげんしゃ",
  なんぢ: "なんじ",
  なんぢら: "なんじら",
  しゆ: "しゅ",
  なほ: "なお",
  こゑ: "こえ",
  みづ: "みず",
  さづ: "さず",
  むかふ: "むかう",
  うへ: "うえ",
  かへりみ: "かえりみ",
  いづく: "いずく",
  つひ: "つい",
  きやうだい: "きょうだい",
  まづ: "まず",
  となへ: "となえ",
  いつはり: "いつわり",
  おほい: "おおい",
  わう: "おう",
  つかひ: "つかい",
  あらは: "あらわ",
  いひ: "いい",
  いふ: "いう",
  とは: "とわ",
  とひ: "とい",
  とふ: "とう",
  こたへ: "こたえ",
  あひ: "あい",
  あへ: "あえ",
  をれ: "おれ",
  をんな: "おんな",
  をる: "おる",
  // John 2
  ぶだうしゆ: "ぶどうしゅ",
  かかはり: "かかわり",
  むかひ: "むかい",
  そなへ: "そなえ",
  ふるまひ: "ふるまい",
  かはり: "かわり",
  おほよ: "およ",
  たけなは: "たけなわ",
  おひ: "おい",
  たふ: "たお",
  なは: "なわ",
  りやうがへ: "りょうがえ",
  あきなひ: "あきない",
  おもひ: "おもい",
  くらは: "くらわ",
  よみがへ: "よみがえ",
  せいしよ: "せいしょ",
  おほく: "おおく",
  みづから: "みずから",
  ゆゑ: "ゆえ",
  いはひ: "いわい",
  すぎこしのいはひ: "すぎこしのいわい",
  じふ: "じゅう",
  // John 3-21
  あしなへ: "あしなえ",
  あたは: "あたわ",
  あたひ: "あたい",
  あたふ: "あたう",
  あたへ: "あたえ",
  あづか: "あずか",
  あは: "あわ",
  あひだ: "あいだ",
  あひたがひ: "あいたがい",
  あふ: "あう",
  あらそひ: "あらそい",
  あらひ: "あらい",
  あらふ: "あらう",
  あらへ: "あらえ",
  あるひ: "あるい",
  いづ: "いず",
  いづこ: "いずこ",
  いつはりもの: "いつわりもの",
  いづみ: "いずみ",
  いづれ: "いずれ",
  いとは: "いとわ",
  いは: "いわ",
  いへのうち: "いえのうち",
  いへのもの: "いえのもの",
  うけがは: "うけがわ",
  うつたふ: "うったう",
  うつたへ: "うったえ",
  うつは: "うつわ",
  うはぎ: "うわぎ",
  うばひ: "うばい",
  うばふ: "うばう",
  うはべ: "うわべ",
  うれひ: "うれい",
  うれふ: "うれう",
  うれへ: "うれえ",
  うゑ: "うえ",
  うを: "うお",
  おこなひ: "おこない",
  おとろへ: "おとろえ",
  おひつか: "おいつか",
  おほ: "おお",
  おほいなるひ: "おおいなるひ",
  おほか: "おおか",
  おほかぜ: "おおかぜ",
  おほかみ: "おおかみ",
  おほき: "おおき",
  おほごゑ: "おおごえ",
  おほせ: "おおせ",
  おほぜい: "おおぜい",
  おほむぎ: "おおむぎ",
  おもは: "おもわ",
  おもひいだ: "おもいいだ",
  おもふ: "おもう",
  おもへ: "おもえ",
  かう: "こう",
  がうたう: "ごうとう",
  かうべ: "こうべ",
  かかは: "かかわ",
  がくしや: "がくしゃ",
  かたはら: "かたわら",
  かなは: "かなわ",
  かは: "かわ",
  かひ: "かい",
  かへ: "かえ",
  かへつ: "かえっ",
  かへり: "かえり",
  かほ: "かお",
  かりほずまひ: "かりほずまい",
  きのふ: "きのう",
  きふじ: "きゅうじ",
  ぎゐん: "ぎいん",
  くづ: "くず",
  くにぢう: "くにじゅう",
  くは: "くわ",
  くはふ: "くわう",
  くひ: "くい",
  くひもの: "くいもの",
  くらひ: "くらい",
  くらふ: "くらう",
  くわいだう: "かいどう",
  けふ: "きょう",
  けんゐ: "けんい",
  こたふ: "こたう",
  こひ: "こい",
  こふ: "こう",
  こへ: "こえ",
  さいはひ: "さいわい",
  さづけ: "さずけ",
  さはる: "さわる",
  されかうべ: "されこうべ",
  しうと: "しゅうと",
  じふじか: "じゅうじか",
  じふに: "じゅうに",
  しや: "しゃ",
  しゆろ: "しゅろ",
  しよく: "しょく",
  しよくもつ: "しょくもつ",
  すくは: "すくわ",
  すくひ: "すくい",
  すくひぬし: "すくいぬし",
  すなは: "すなわ",
  すまひ: "すまい",
  すゑ: "すえ",
  そなは: "そなわ",
  そなへび: "そなえび",
  たがひ: "たがい",
  たくは: "たくわ",
  たづ: "たず",
  たづさへ: "たずさえ",
  たづぬ: "たずぬ",
  たづね: "たずね",
  たとひ: "たとい",
  たとへ: "たとえ",
  たふと: "とうと",
  たふれ: "たおれ",
  たまは: "たまわ",
  たまひ: "たまい",
  たまふ: "たまう",
  たらひ: "たらい",
  ちひさ: "ちいさ",
  ちやう: "ちょう",
  ちゆうしん: "ちゅうしん",
  つかふ: "つかう",
  つかへ: "つかえ",
  つまづ: "つまず",
  てうちん: "ちょうちん",
  てぬぐひ: "てぬぐい",
  てんのつかひ: "てんのつかい",
  とぢ: "とじ",
  となふ: "となう",
  とへ: "とえ",
  とほ: "とお",
  とらへ: "とらえ",
  ながらへ: "ながらえ",
  なにゆゑ: "なにゆえ",
  ならはし: "ならわし",
  にじふ: "にじゅう",
  には: "にわ",
  にはとり: "にわとり",
  にほひ: "におい",
  にほひあぶら: "においあぶら",
  ぬぐひ: "ぬぐい",
  ぬひめ: "ぬいめ",
  ねがは: "ねがわ",
  ねがひ: "ねがい",
  ねがふ: "ねがう",
  はうむ: "ほうむ",
  はうむら: "ほうむら",
  はうむり: "ほうむり",
  ひつじかひ: "ひつじかい",
  ひつじのをり: "ひつじのおり",
  ひとまはり: "ひとまわり",
  ひやく: "ひゃく",
  びやく: "びゃく",
  ひろひ: "ひろい",
  ぶだうのき: "ぶどうのき",
  ふりかへり: "ふりかえり",
  まう: "もう",
  まじはり: "まじわり",
  まづしき: "まずしき",
  まつた: "まった",
  まつたく: "まったく",
  まどは: "まどわ",
  まとひ: "まとい",
  まへ: "まえ",
  みづうみ: "みずうみ",
  みづか: "みずか",
  みづがめ: "みずがめ",
  みやきよめのいはひ: "みやきよめのいわい",
  むかへ: "むかえ",
  めしうど: "めしゅうど",
  めしひ: "めしい",
  もちゐ: "もちい",
  もつと: "もっと",
  もとゐ: "もとい",
  ものいふ: "ものいう",
  やうか: "ようか",
  やくしよ: "やくしょ",
  やとは: "やとわ",
  やとひびと: "やといびと",
  やまひ: "やまい",
  ゆふげ: "ゆうげ",
  よつか: "よっか",
  よばは: "よばわ",
  よみがへり: "よみがえり",
  らう: "ろう",
  りやうしん: "りょうしん",
  ろくわい: "ろかい",
  わざはひ: "わざわい",
  ゐど: "いど",
  ゐなか: "いなか",
  をか: "おか",
  をかす: "おかす",
  をがみ: "おがみ",
  をさ: "おさ",
  をさなご: "おさなご",
  をさむ: "おさむ",
  をさめ: "おさめ",
  をし: "おし",
  をしふ: "おしう",
  をしへ: "おしえ",
  をしま: "おしま",
  をそる: "おそる",
  をつと: "おっと",
  をは: "おわ",
  をはり: "おわり",
  をはりのひ: "おわりのひ",
  をはれ: "おわれ",
  をら: "おら",
  をり: "おり",
  をりをり: "おりおり",
};

// Readings that legitimately contain non-initial は/ひ/ふ/へ/ほ or づ/ぢ in modern kana.
const MODERN_H_ALLOWLIST = new Set([
  "あしきひと",
  "あたらしきひと",
  "いえのひと",
  "おしはかり",
  "ていはつ",
  "なやめるひと",
  "にょうはち",
  "ふるきひと",
  "もろもろのひと",
  "よのひと",
  "はは",
  "こひつじ",
  "あくるひ",
  "そは",
  "おおいなるひ",
  "おわりのひ",
  "かりほずまい",
  "すてふだ",
  "てのひら",
  "のうふ",
  "はなはだ",
  "あるひと",
  "ひれふし",
  "つくりはじめ",
  "みぎひだり",
  "ただひと",
  "ほふ",
  "ひれふ",
  "いやはて",
  "しはじ",
  "たはた",
  "いほうじん",
  "すはだ",
  "ただしきひと",
  "えいへい",
  "いいふら",
  "むほん",
  "ざいほう",
  "おきふし",
  "としより",
  "あさひ",
  "いいはり",
  "いいひろめ",
  "いいふく",
  "いいふせぎ",
  "いくひ",
  "いちはや",
  "いふく",
  "いほう",
  "おもいはかる",
  "かいほう",
  "きょうふだ",
  "きょうほう",
  "きょうほうし",
  "ぎゃくふう",
  "くつのひも",
  "けはい",
  "こうへい",
  "このひ",
  "さいふ",
  "しはいにん",
  "しゅくふく",
  "じひ",
  "ぜんちほう",
  "ちのはたけ",
  "ちふる",
  "つぎのひ",
  "つげひろめ",
  "つるぎのは",
  "どうはい",
  "なにほど",
  "はじめのひ",
  "はばひろく",
  "はんしはんしょう",
  "ひとひ",
  "ひのひかり",
  "ひれふさ",
  "ふたふり",
  "ふほう",
  "ほどへ",
  "ほふり",
  "ほほ",
  "ぼうふり",
  "みちのほとり",
  "きよきひと",
  "ぎふ",
  "ことひき",
  "さばきのひ",
  "しょうひん",
  "しょほ",
  "すえのひ",
  "せんにひゃく",
  "だいはち",
  "とうはしん",
  "はげしきひ",
  "ほうほう",
  "みっかはん",
  "もろは",
  "よきひ",
  "ろうふ",
  "わずかのひ",
  "もは",
  "もはや",
  "よのはじめ",
  "よるひる",
  "れいふく",
  "にひゃく",
  "ごひゃく",
  "れいはい",
  "しはい",
  "しほう",
  "ちほう",
  "さいほう",
  "じゅうはち",
  "おひつじ",
  "めひつじ",
  "ちちはは",
  "みはか",
  "みひかり",
  "まひる",
  "いしはら",
  "うしろへ",
  "れいはいしゃ",
  "はなは",
  "ひとりひとり",
  "めいはく",
  "もはん",
  "ざいひょう",
  "しょはん",
  "あいはかり",
  "あせふき",
  "あつきひ",
  "あふれ",
  "あめふり",
  "いいは",
  "いいひらき",
  "いいひらく",
  "いいふくめ",
  "いいふせ",
  "いくほど",
  "いずれのひ",
  "いちじるしきひ",
  "うちひし",
  "おおくのひ",
  "かいふく",
  "かしこきひと",
  "きざはし",
  "きへい",
  "くちは",
  "くちはつ",
  "くちはて",
  "こくはく",
  "こびへつらい",
  "しひゃくねん",
  "しゅへい",
  "しょくひん",
  "しょほう",
  "すなはま",
  "すひき",
  "すべてのひと",
  "たいへい",
  "ときはな",
  "はつほ",
  "ほかのひと",
  "ほふりば",
  "まえのふみ",
  "むほう",
  "ものほ",
  "よきひと",
]);
const MODERN_DAKUTEN_ALLOWLIST = new Set([
  "きづき",
  "ちりぢり",
  "づく",
  "みちづれ",
  "やづくり",
  "こころづかい",
  "いろづき",
  "いろづく",
  "さかづき",
  "ちかづ",
  "ちかづく",
  "ちかづき",
  "ちかづけ",
  "つづ",
  "つづく",
  "つづき",
  "つづけ",
  "みかづき",
  "もとづ",
  "なづ",
]);

const MODERN_PATTERN_ALLOWLIST = new Set([
  "おしゆ",
  "じゆう",
  "くわう",
  "おりよき",
  "さりゆく",
  "なりゆき",
  "りゆう",
  "もりやく",
  "こくはく",
]);

function modernize(reading) {
  return MODERN[reading] ?? reading;
}

function assertModernKana(reading, label) {
  if (
    (/[ゐゑを]/.test(reading) &&
      !["きをおと", "ものをつくりしかみ"].includes(reading)) ||
    (/[ぢづ]/.test(reading) && !MODERN_DAKUTEN_ALLOWLIST.has(reading)) ||
    (/.[はひふへほ]/.test(reading) && !MODERN_H_ALLOWLIST.has(reading)) ||
    (!MODERN_PATTERN_ALLOWLIST.has(reading) &&
      /(?:くは|ぐは|^わう|[^い]わう|[きしちにひみりぎじぢびぴ]やう|じ[やゆよ]|しゆ|り[やゆよ])/.test(
        reading,
      ))
  ) {
    throw new Error(`Unmodernized historical kana (${reading}) in ${label}`);
  }
}

function glossId(surface, reading) {
  return `${surface}|${reading}`;
}

function pushText(tokens, text) {
  // Match whole names so short names cannot split a longer one.
  for (const [s] of text.matchAll(/[ァ-ヵー]+|[^ァ-ヵー]+/g)) {
    tokens.push(
      /^[ァ-ヵー]/.test(s)
        ? { t: "name", s, g: `name|${s}` }
        : { t: "text", s },
    );
  }
}

function assertNoBareKanji(tokens, label) {
  for (const token of tokens) {
    if (token.t !== "word" && /[々〇\u3400-\u9fff]/.test(token.s)) {
      throw new Error(`Unannotated kanji in ${label}: ${token.s}`);
    }
  }
}

function parseMarked(marked, label = marked) {
  const tokens = [];
  const pattern = /([々〇\u3400-\u9fff]+)\{([^}]+)\}/g;
  let cursor = 0;
  for (const match of marked.matchAll(pattern)) {
    pushText(tokens, marked.slice(cursor, match.index));
    assertModernKana(match[2], `${label} (${match[1]})`);
    tokens.push({
      t: "word",
      s: match[1],
      r: match[2],
      g: glossId(match[1], match[2]),
    });
    cursor = match.index + match[0].length;
  }
  pushText(tokens, marked.slice(cursor));
  assertNoBareKanji(tokens, label);
  return tokens;
}

function stripMarked(marked) {
  return marked.replace(/\{[^}]+\}/g, "");
}

function parseMeiji(source, modernReadings) {
  const chapters = [];
  let paragraphs = [];
  let current = [];
  let sawHeading = false;
  let expectedVerse = 1;

  function finishParagraph() {
    if (current.length) {
      paragraphs.push(current);
      current = [];
    }
  }

  function finishChapter() {
    finishParagraph();
    if (paragraphs.length) chapters.push(paragraphs);
    paragraphs = [];
  }

  for (const rawLine of source.split("\n")) {
    const line = rawLine.trim();
    if (!line) {
      finishParagraph();
      continue;
    }
    if (/^==\s*第.+章\s*==$/.test(line)) {
      finishChapter();
      sawHeading = true;
      expectedVerse = 1;
      continue;
    }
    if (!sawHeading)
      throw new Error(`Meiji verse before a chapter heading: ${line}`);
    const verseMatch = line.match(/^(\d+)(?:-(\d+))?\s+([\s\S]+)$/);
    if (!verseMatch) throw new Error(`Bad Meiji line: ${line}`);
    const n = Number(verseMatch[1]);
    const end = verseMatch[2] ? Number(verseMatch[2]) : undefined;
    if (n !== expectedVerse) {
      throw new Error(
        `Expected Meiji chapter ${chapters.length + 1} verse ${expectedVerse}, got ${n}`,
      );
    }
    if (end !== undefined && end <= n) {
      throw new Error(`Bad Meiji verse range ${n}-${end}`);
    }
    expectedVerse = (end ?? n) + 1;
    const body = verseMatch[3];
    const tokens = [];
    const pattern = /\{\{ruby\|([^|]+)\|([^}]+)\}\}/g;
    let cursor = 0;
    for (const match of body.matchAll(pattern)) {
      pushText(tokens, body.slice(cursor, match.index));
      const surface = match[1];
      const reading = modernReadings ? match[2] : modernize(match[2]);
      assertModernKana(
        reading,
        `Meiji ${chapters.length + 1}:${n} (${surface})`,
      );
      tokens.push({
        t: "word",
        s: surface,
        r: reading,
        g: glossId(surface, reading),
      });
      cursor = match.index + match[0].length;
    }
    pushText(tokens, body.slice(cursor));
    assertNoBareKanji(tokens, `Meiji ${chapters.length + 1}:${n}`);
    current.push(end !== undefined ? { n, end, tokens } : { n, tokens });
  }
  finishChapter();
  return chapters;
}

function parseTaisho(source, plain) {
  const chapters = new Map();
  let chapterNumber = null;
  let expectedVerse = 1;
  let verses = [];

  function finishChapter() {
    if (chapterNumber === null) return;
    const sourceVerses = plain.chapters[String(chapterNumber)]?.verses;
    if (!sourceVerses) {
      throw new Error(`No plain text for Taisho chapter ${chapterNumber}`);
    }
    const expectedCount = Object.keys(sourceVerses).length;
    if (verses.length !== expectedCount) {
      throw new Error(
        `Taisho chapter ${chapterNumber} has ${verses.length} verses, expected ${expectedCount}`,
      );
    }
    chapters.set(chapterNumber, verses);
    verses = [];
  }

  for (const rawLine of source.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    const heading = line.match(/^##\s*(\d+)$/);
    if (heading) {
      finishChapter();
      chapterNumber = Number(heading[1]);
      expectedVerse = 1;
      continue;
    }
    if (chapterNumber === null) {
      throw new Error(`Taisho verse before a chapter heading: ${line}`);
    }
    const match = line.match(/^(\d+)(?:-(\d+))?\s+([\s\S]+)$/);
    if (!match) throw new Error(`Bad Taisho line: ${line}`);
    const n = Number(match[1]);
    if (n !== expectedVerse) {
      throw new Error(
        `Expected Taisho ${chapterNumber}:${expectedVerse}, got ${n}`,
      );
    }
    const end = match[2] ? Number(match[2]) : undefined;
    if (end !== undefined && end <= n)
      throw new Error(`Bad Taisho verse range ${n}-${end}`);
    expectedVerse = (end ?? n) + 1;
    const key = end ? `${n}-${end}` : String(n);
    const marked = match[3];
    const stripped = stripMarked(marked);
    const sourceVerses = plain.chapters[String(chapterNumber)]?.verses;
    if (!sourceVerses) {
      throw new Error(`No plain text for Taisho chapter ${chapterNumber}`);
    }
    if (stripped !== sourceVerses[key]) {
      throw new Error(
        `Taisho ${chapterNumber}:${n} does not match the source.\n marked: ${stripped}\n source: ${sourceVerses[key]}`,
      );
    }
    verses.push({
      n,
      end,
      tokens: parseMarked(marked, `Taisho ${chapterNumber}:${n}`),
    });
  }
  finishChapter();
  return chapters;
}

function groupTaisho(verses, breaks) {
  const paragraphs = [];
  let current = [];
  for (const verse of verses) {
    current.push(verse);
    if (breaks.has(verse.end ?? verse.n)) {
      paragraphs.push(current);
      current = [];
    }
  }
  if (current.length) paragraphs.push(current);
  return paragraphs;
}

function collectIds(paragraphs) {
  const ids = new Set();
  for (const paragraph of paragraphs) {
    for (const verse of paragraph) {
      for (const token of verse.tokens) {
        if (token.g) ids.add(token.g);
      }
    }
  }
  return ids;
}

function parseKjv(source) {
  const chapters = new Map();
  let chapterNumber = null;
  let expectedVerse = 1;
  let verses = [];

  function finishChapter() {
    if (chapterNumber === null) return;
    chapters.set(chapterNumber, verses);
    verses = [];
  }

  for (const rawLine of source.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    const heading = line.match(/^##\s*(\d+)$/);
    if (heading) {
      finishChapter();
      chapterNumber = Number(heading[1]);
      expectedVerse = 1;
      continue;
    }
    if (chapterNumber === null) {
      throw new Error(`KJV verse before a chapter heading: ${line}`);
    }
    const match = line.match(/^(\d+)\s+([\s\S]+)$/);
    if (!match) throw new Error(`Bad KJV line: ${line}`);
    const n = Number(match[1]);
    if (n !== expectedVerse) {
      throw new Error(
        `Expected KJV ${chapterNumber}:${expectedVerse}, got ${n}`,
      );
    }
    expectedVerse += 1;
    verses.push({ n, text: match[2] });
  }
  finishChapter();
  return chapters;
}

const actsRomans = JSON.parse(
  fs.readFileSync(path.join(root, "data/acts-romans-glosses.json"), "utf8"),
);

const epistles = JSON.parse(
  fs.readFileSync(path.join(root, "data/epistles-glosses.json"), "utf8"),
);

// Validate shared supplements after all books using them have been built.
const usedEntries = new Map(
  [mark, additions, actsRomans, epistles].map((table) => [table, new Set()]),
);

const ntGlosses = {};

function buildBook({
  id,
  title,
  meijiTitle,
  supplement,
  sharedGlosses = glosses,
  taisho = `taisho-${id}`,
  reference = `${taisho}-plain`,
}) {
  const plain = JSON.parse(
    fs.readFileSync(path.join(root, `data/${reference}.json`), "utf8"),
  );
  const meijiChapters = parseMeiji(
    fs.readFileSync(path.join(root, `data/meiji-${id}.wiki`), "utf8"),
    supplement !== undefined,
  );
  const taishoChapters = parseTaisho(
    fs.readFileSync(path.join(root, `data/${taisho}.txt`), "utf8"),
    plain,
  );
  const kjvChapters = parseKjv(
    fs.readFileSync(path.join(root, `data/kjv-${id}.txt`), "utf8"),
  );

  const chapterNumbers = [...taishoChapters.keys()].sort((a, b) => a - b);
  if (meijiChapters.length !== chapterNumbers.length) {
    throw new Error(
      `Expected ${chapterNumbers.length} Meiji chapters, got ${meijiChapters.length}`,
    );
  }
  if (kjvChapters.size !== chapterNumbers.length) {
    throw new Error(
      `Expected ${chapterNumbers.length} KJV chapters, got ${kjvChapters.size}`,
    );
  }
  if (chapterNumbers.some((n, index) => n !== index + 1)) {
    throw new Error(
      `Taisho chapters are not numbered from 1: ${chapterNumbers.join(", ")}`,
    );
  }

  const used = new Set();
  const chapters = chapterNumbers.map((number, index) => {
    const meiji = meijiChapters[index];
    const taisho = taishoChapters.get(number);
    const kjv = kjvChapters.get(number);
    const meijiVerses = meiji.flat();
    const meijiCovered = meijiVerses.reduce(
      (sum, verse) => sum + ((verse.end ?? verse.n) - verse.n + 1),
      0,
    );
    const last = taisho.at(-1);
    const taishoCovered = last.end ?? last.n;
    if (meijiCovered !== taishoCovered) {
      throw new Error(
        `Chapter ${number}: ${taishoCovered} Taisho verses and ${meijiCovered} Meiji verses`,
      );
    }
    if (!kjv || kjv.length !== taishoCovered) {
      throw new Error(
        `Chapter ${number}: ${taishoCovered} Taisho verses and ${kjv?.length ?? 0} KJV verses`,
      );
    }
    const breaks = new Set(
      meiji.map((paragraph) => {
        const last = paragraph.at(-1);
        return last.end ?? last.n;
      }),
    );
    const taishoParagraphs = groupTaisho(taisho, breaks);
    for (const id of collectIds([...meiji, ...taishoParagraphs])) used.add(id);

    return {
      number,
      editions: [
        {
          id: "taisho",
          label: "大正改訳",
          year: "1917",
          book: title,
          paragraphs: taishoParagraphs,
        },
        {
          id: "meiji",
          label: "明治元訳",
          year: "1880",
          book: meijiTitle,
          paragraphs: meiji,
        },
      ],
      kjv,
    };
  });

  const bookGlosses = {};
  const tracked = usedEntries.get(supplement);
  for (const key of used) {
    if (sharedGlosses[key]) {
      bookGlosses[key] = sharedGlosses[key];
      continue;
    }

    const alias = supplement?.aliases[key];
    const entry = supplement?.dictionary?.[key];
    if (alias) {
      if (!sharedGlosses[alias])
        throw new Error(`Unknown gloss alias: ${alias}`);
      bookGlosses[key] = sharedGlosses[alias];
      tracked.add(key);
    } else if (entry) {
      const [lemma, reading, sense] = entry;
      bookGlosses[key] = {
        lemma,
        reading,
        pos: "Word",
        senses: [sense],
        source: "jmdict",
        jisho: lemma,
        note: "",
      };
      tracked.add(key);
    } else {
      const [surface, reading] = key.split("|");
      const name = surface === "name";
      const lemma = name ? reading : surface;
      const noteKey = supplement?.notes[key] ? key : lemma;
      const sense = supplement?.notes[noteKey];
      if (!sense) throw new Error(`Missing ${id} gloss: ${key}`);
      tracked.add(noteKey);
      bookGlosses[key] = {
        lemma,
        reading,
        pos: name ? "Katakana" : "In context",
        senses: [sense],
        source: "note",
        jisho: lemma,
        note: "",
      };
    }
  }
  if (!supplement) {
    const unused = Object.keys(glosses).filter((key) => !used.has(key));
    if (unused.length) throw new Error(`Unused glosses: ${unused.join(", ")}`);
  }

  const book = {
    book: title,
    chapters,
    glosses: supplement ? bookGlosses : glosses,
  };

  fs.writeFileSync(
    path.join(root, `src/data/${id}.json`),
    `${JSON.stringify(book)}\n`,
  );
  console.log(
    `Wrote ${id}.json with ${used.size} glosses and ${chapters.length} chapters (${chapters
      .map((chapter) => chapter.kjv.length)
      .join(" + ")} verses).`,
  );
  Object.assign(ntGlosses, book.glosses);
  return book.glosses;
}

buildBook({
  id: "john",
  title: "ヨハネ傳福音書",
  meijiTitle: "約翰傳福音書",
  taisho: "taisho-marked",
  reference: "taisho-plain",
});
const markGlosses = buildBook({
  id: "mark",
  title: "マルコ傳福音書",
  meijiTitle: "馬可傳福音書",
  supplement: mark,
});

const sharedGlosses = { ...glosses, ...markGlosses };
const matthewGlosses = buildBook({
  id: "matthew",
  title: "マタイ傳福音書",
  meijiTitle: "馬太傳福音書",
  supplement: additions,
  sharedGlosses,
});
const lukeGlosses = buildBook({
  id: "luke",
  title: "ルカ傳福音書",
  meijiTitle: "路加傳福音書",
  supplement: additions,
  sharedGlosses,
});

const gospelGlosses = { ...sharedGlosses, ...matthewGlosses, ...lukeGlosses };
const actsGlosses = buildBook({
  id: "acts",
  title: "使徒行傳",
  meijiTitle: "使徒行傳",
  supplement: actsRomans,
  sharedGlosses: gospelGlosses,
});
const romansGlosses = buildBook({
  id: "romans",
  title: "ロマ人への書",
  meijiTitle: "羅馬書",
  supplement: actsRomans,
  sharedGlosses: gospelGlosses,
});

const earlierGlosses = { ...gospelGlosses, ...actsGlosses, ...romansGlosses };
for (const [id, title, meijiTitle] of [
  ["1-corinthians", "コリント人への前の書", "哥林多前書"],
  ["2-corinthians", "コリント人への後の書", "哥林多後書"],
  ["galatians", "ガラテヤ人への書", "加拉太書"],
  ["ephesians", "エペソ人への書", "以弗所書"],
  ["philippians", "ピリピ人への書", "腓立比書"],
  ["colossians", "コロサイ人への書", "哥羅西書"],
  ["1-thessalonians", "テサロニケ人への前の書", "帖撒羅尼迦前書"],
  ["2-thessalonians", "テサロニケ人への後の書", "帖撒羅尼迦後書"],
  ["1-timothy", "テモテへの前の書", "提摩太前書"],
  ["2-timothy", "テモテへの後の書", "提摩太後書"],
  ["titus", "テトスへの書", "提多書"],
  ["philemon", "ピレモンへの書", "腓利門書"],
  ["hebrews", "ヘブル人への書", "希伯來書"],
  ["james", "ヤコブの書", "雅各書"],
  ["1-peter", "ペテロの前の書", "彼得前書"],
  ["2-peter", "ペテロの後の書", "彼得後書"],
  ["1-john", "ヨハネの第一の書", "約翰第一書"],
  ["2-john", "ヨハネの第二の書", "約翰第二書"],
  ["3-john", "ヨハネの第三の書", "約翰第三書"],
  ["jude", "ユダの書", "猶太書"],
  ["revelation", "ヨハネの默示録", "約翰默示録"],
]) {
  buildBook({
    id,
    title,
    meijiTitle,
    supplement: epistles,
    sharedGlosses: earlierGlosses,
  });
}

for (const [supplement, used] of usedEntries) {
  for (const table of Object.values(supplement)) {
    const unused = Object.keys(table).filter((key) => !used.has(key));
    if (unused.length) throw new Error(`Unused glosses: ${unused.join(", ")}`);
  }
}

// Meiji OT has no ruby. Match the longest listed word at each position,
// keeping dictionary readings in the popover only.
const vocabulary = JSON.parse(
  fs.readFileSync(path.join(root, "data/old-testament-glosses.json"), "utf8"),
);
const otWords = new Map();
function addWord(surface, gloss) {
  if (
    !/^(?:[\p{Script=Han}々]+|[\p{Script=Katakana}ー]+)$/u.test(surface) ||
    !gloss?.reading ||
    !gloss.senses[0]
  ) {
    throw new Error(`Invalid Old Testament gloss: ${surface}`);
  }
  if (otWords.has(surface)) throw new Error(`Duplicate word: ${surface}`);
  otWords.set(surface, gloss);
}
for (const key of vocabulary.shared) {
  const entry = ntGlosses[key];
  if (!entry) throw new Error(`Unknown shared gloss: ${key}`);
  // NT notes can refer to particular verses or differences between editions.
  addWord(key.split("|")[0], { ...entry, note: "" });
}
for (const [lemma, [reading, sense]] of Object.entries(vocabulary.notes)) {
  addWord(lemma, {
    lemma,
    reading,
    senses: [sense],
    pos: "Word",
    source: "note",
    jisho: lemma,
    note: "",
  });
}

// Index shared prefixes once. Track the last complete word while walking
// the text so a partial match never hides a shorter valid gloss.
const wordRoot = { children: new Map() };
for (const word of otWords.keys()) {
  let node = wordRoot;
  for (let i = 0; i < word.length; i++) {
    if (!node.children.has(word[i]))
      node.children.set(word[i], { children: new Map() });
    node = node.children.get(word[i]);
  }
  node.word = word;
}

function parseOldTestament(text, bookGlosses, label) {
  const tokens = [];
  let cursor = 0;
  function appendText(s) {
    if (/[\p{Script=Han}々]/u.test(s))
      throw new Error(`Missing gloss at ${label}: ${s}`);
    if (s) tokens.push({ t: "text", s });
  }
  for (let i = 0; i < text.length; i++) {
    let node = wordRoot.children.get(text[i]);
    if (!node) continue;
    let s = node.word;
    for (let j = i + 1; j < text.length; j++) {
      node = node.children.get(text[j]);
      if (!node) break;
      if (node.word) s = node.word;
    }
    if (!s) continue;
    appendText(text.slice(cursor, i));
    bookGlosses[s] = otWords.get(s);
    tokens.push({ t: "word", s, g: s });
    cursor = i + s.length;
    i = cursor - 1;
  }
  appendText(text.slice(cursor));
  return tokens;
}

function buildOldTestamentBook(id, title, chapterCount) {
  const japanese = JSON.parse(
    fs.readFileSync(path.join(root, `data/meiji-${id}.json`), "utf8"),
  );
  const english = parseKjv(
    fs.readFileSync(path.join(root, `data/kjv-${id}.txt`), "utf8"),
  );
  if (japanese.length !== chapterCount || english.size !== chapterCount) {
    throw new Error(`Expected ${chapterCount} chapters in ${id}`);
  }
  const bookGlosses = {};
  const chapters = japanese.map((texts, index) => {
    const number = index + 1;
    const kjv = english.get(number);
    let nextVerse = 1;
    const verses = texts.map((entry) => {
      // A single Meiji passage can span several numbered English verses.
      const range = typeof entry !== "string";
      const { n, end, text } = range
        ? (entry ?? {})
        : { n: nextVerse, text: entry };
      if (n !== nextVerse || (range && (!Number.isInteger(end) || end <= n))) {
        throw new Error(`Invalid verse range at ${id} ${number}:${nextVerse}`);
      }
      const label = `${id} ${number}:${n}`;
      if (
        typeof text !== "string" ||
        !text.trim() ||
        text.includes("�") ||
        /&#(?:x[0-9a-f]+|[0-9]+);/i.test(text)
      ) {
        throw new Error(`Invalid text at ${label}`);
      }
      const tokens = parseOldTestament(text, bookGlosses, label);
      nextVerse = (end ?? n) + 1;
      return { n, end, tokens };
    });
    if (!kjv?.length || nextVerse !== kjv.length + 1) {
      throw new Error(`Verse count mismatch in ${id} ${number}`);
    }
    return {
      number,
      editions: [
        {
          id: "meiji",
          label: "明治元訳",
          year: "1887",
          book: title,
          paragraphs: [verses],
        },
      ],
      kjv,
    };
  });
  fs.writeFileSync(
    path.join(root, `src/data/${id}.json`),
    `${JSON.stringify({ book: title, chapters, glosses: bookGlosses })}\n`,
  );
}

buildOldTestamentBook("genesis", "創世記", 50);
buildOldTestamentBook("exodus", "出エジプト記", 40);
buildOldTestamentBook("leviticus", "レビ記", 27);
buildOldTestamentBook("numbers", "民数記", 36);
buildOldTestamentBook("deuteronomy", "申命記", 34);
buildOldTestamentBook("joshua", "ヨシュア記", 24);
buildOldTestamentBook("judges", "士師記", 21);
buildOldTestamentBook("ruth", "ルツ記", 4);
buildOldTestamentBook("1-samuel", "サムエル記上", 31);
buildOldTestamentBook("2-samuel", "サムエル記下", 24);
buildOldTestamentBook("1-kings", "列王記上", 22);
buildOldTestamentBook("2-kings", "列王記下", 25);
buildOldTestamentBook("1-chronicles", "歴代誌上", 29);
buildOldTestamentBook("2-chronicles", "歴代誌下", 36);
buildOldTestamentBook("ezra", "エズラ記", 10);
buildOldTestamentBook("nehemiah", "ネヘミヤ記", 13);
buildOldTestamentBook("esther", "エステル記", 10);
buildOldTestamentBook("job", "ヨブ記", 42);
buildOldTestamentBook("psalms", "詩篇", 150);
buildOldTestamentBook("proverbs", "箴言", 31);
buildOldTestamentBook("ecclesiastes", "コヘレトの言葉", 12);
buildOldTestamentBook("song-of-solomon", "雅歌", 8);
buildOldTestamentBook("isaiah", "イザヤ書", 66);
buildOldTestamentBook("jeremiah", "エレミヤ書", 52);
buildOldTestamentBook("lamentations", "哀歌", 5);
buildOldTestamentBook("ezekiel", "エゼキエル書", 48);
buildOldTestamentBook("daniel", "ダニエル書", 12);
buildOldTestamentBook("hosea", "ホセア書", 14);
buildOldTestamentBook("joel", "ヨエル書", 3);
buildOldTestamentBook("amos", "アモス書", 9);
buildOldTestamentBook("obadiah", "オバデヤ書", 1);
buildOldTestamentBook("jonah", "ヨナ書", 4);
buildOldTestamentBook("micah", "ミカ書", 7);
buildOldTestamentBook("nahum", "ナホム書", 3);
buildOldTestamentBook("habakkuk", "ハバクク書", 3);
buildOldTestamentBook("zephaniah", "ゼファニヤ書", 3);
buildOldTestamentBook("haggai", "ハガイ書", 2);
buildOldTestamentBook("zechariah", "ゼカリヤ書", 14);
buildOldTestamentBook("malachi", "マラキ書", 4);

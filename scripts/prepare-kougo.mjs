import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { bookNames, bookSlug, KYUJITAI_MAP } from "../src/lib/chapter.ts";

import { addKougoReadings, loadKougoTokenizer } from "./kougo-furigana.mjs";

const source = "https://ekotoba.org/data/Kougo1955_Japanese.txt";
const digest =
  "dc146231c489d91d2e8c54b75557afeb592f130d3877e7353e7581f684e4e0be";
const sourceCachePath = ".dev-data/kougo-source.txt";

// Reader anchors and annotations always use the existing English numbering.
const numberingNotes = {
  "2 Corinthians 13":
    "Kōgo 12 spans verses 12–13 here. Kōgo 13 appears at verse 14.",
  "3 John 1": "Verse 14 includes Kōgo 14 and 15.",
  "Revelation 12":
    "Verse 17 includes Kōgo 17 and 18. The final sentence corresponds to the start of KJV 13:1.",
};

// Modern 1955 Kōgo words not covered by classical Meiji/Taishō glosses.
const KOUGO_EXTRA_GLOSSES = {
  仲間: ["なかま", "noun", ["companion", "fellow", "associate"]],
  仲: ["なか", "noun", ["relation", "companion"]],
  脂肪: ["しぼう", "noun", ["fat", "suet"]],
  肪: ["ぼう", "noun", ["fat"]],
  内臓: ["ないぞう", "noun", ["internal organs", "entrails", "inwards"]],
  臓: ["ぞう", "noun", ["internal organs", "entrails"]],
  立枠: ["たてわく", "noun", ["upright frame", "board"]],
  枠: ["わく", "noun", ["frame", "border"]],
  這: ["はう", "verb", ["crawl", "creep"]],
  薫香: ["くんこう", "noun", ["incense", "sweet fragrance"]],
  薫: ["かおる", "noun", ["fragrance", "incense"]],
  事績: ["じせき", "noun", ["deeds", "acts", "achievements"]],
  績: ["せき", "noun", ["deeds", "spun thread"]],
  宦官: ["かんがん", "noun", ["eunuch", "court official"]],
  宦: ["かん", "noun", ["eunuch", "official"]],
  仮庵: ["かりいお", "noun", ["booth", "tabernacle", "temporary shelter"]],
  庵: ["いおり", "noun", ["hut", "booth", "shelter"]],
  純朴: ["じゅんぼく", "noun", ["simple", "innocent", "artless"]],
  純: ["じゅん", "noun", ["pure", "genuine"]],
  枡: ["ます", "noun", ["measure", "bushel"]],
  縞: ["しま", "noun", ["stripe", "striped"]],
  同胞: ["どうほう", "noun", ["brethren", "kinsmen", "fellow countrymen"]],
  胞: ["ほう", "noun", ["womb", "brethren"]],
  控: ["ひかえる", "verb", ["refrain", "hold back", "wait"]],
  裕福: ["ゆうふく", "noun", ["wealthy", "prosperous", "rich"]],
  裕: ["ゆたか", "noun", ["abundant", "wealthy"]],
  弓弦: ["ゆみづる", "noun", ["bowstring"]],
  弦: ["つる", "noun", ["bowstring", "string"]],
  船員: ["せんいん", "noun", ["sailor", "mariner", "crew"]],
  員: ["いん", "noun", ["member", "person"]],
  宮廷: ["きゅうてい", "noun", ["royal court", "palace"]],
  廷: ["てい", "noun", ["court"]],
  近郊: ["きんこう", "noun", ["outskirts", "suburbs", "pasturelands"]],
  郊: ["こう", "noun", ["outskirts", "suburbs"]],
  芯: ["しん", "noun", ["wick", "core"]],
  丸: ["まるい", "adjective", ["round", "whole"]],
  署名: ["しょめい", "noun", ["signature", "sign"]],
  署: ["しょ", "noun", ["sign", "office"]],
  液体: ["えきたい", "noun", ["liquid"]],
  液: ["えき", "noun", ["liquid", "fluid"]],
  勲功: ["くんこう", "noun", ["exploits", "meritorious deeds", "might"]],
  勲: ["くん", "noun", ["merit", "exploit"]],
  事態: ["じたい", "noun", ["situation", "state of affairs"]],
  態: ["たい", "noun", ["state", "condition"]],
  斜面: ["しゃめん", "noun", ["slope", "hillside"]],
  斜: ["ななめ", "noun", ["slanted", "diagonal"]],
  錠: ["じょう", "noun", ["lock", "bolt"]],
  杭: ["くい", "noun", ["stake", "peg", "post"]],
  繰: ["くりかえす", "verb", ["repeat", "reel"]],
  癖: ["くせ", "noun", ["habit"]],
  肺病: ["はいびょう", "noun", ["consumption", "wasting disease"]],
  肺: ["はい", "noun", ["lungs"]],
  担架: ["たんか", "noun", ["stretcher", "bier"]],
  架: ["か", "noun", ["frame", "rack"]],
  娼婦: ["しょうふ", "noun", ["prostitute", "harlot"]],
  娼: ["しょう", "noun", ["prostitute", "harlot"]],
  糞尿: ["ふんにょう", "noun", ["dung and urine"]],
  尿: ["にょう", "noun", ["urine"]],
  雲悌: ["うんてい", "noun", ["siege ladder", "scaling ladder"]],
  悌: ["てい", "noun", ["ladder"]],
  高僧: ["こうそう", "noun", ["high priest", "priest"]],
  僧: ["そう", "noun", ["priest", "monk"]],
  帝: ["てい", "noun", ["emperor", "Caesar"]],
  峻厳: ["しゅんげん", "noun", ["severity", "sternness"]],
  峻: ["しゅん", "noun", ["steep", "stern"]],
  昨年: ["さくねん", "noun", ["last year"]],
  昨: ["さく", "noun", ["previous", "last"]],
  炎症: ["えんしょう", "noun", ["inflammation"]],
  症: ["しょう", "noun", ["symptom", "disease"]],
  潰瘍: ["かいよう", "noun", ["ulcer", "boil", "sore"]],
  瘍: ["よう", "noun", ["ulcer", "sore"]],
  茶色: ["ちゃいろ", "noun", ["brown", "tawny"]],
  茶: ["ちゃ", "noun", ["brown", "tea"]],
  軌道: ["きどう", "noun", ["orbit", "course", "path"]],
  軌: ["き", "noun", ["track", "course"]],
  前哨: ["ぜんしょう", "noun", ["outpost", "garrison"]],
  哨: ["しょう", "noun", ["watch", "outpost"]],
  姫: ["ひめ", "noun", ["princess", "king's daughter"]],
  英明: ["えいめい", "noun", ["wise", "brilliant", "discerning"]],
  英: ["えい", "noun", ["excel", "wise"]],
  軒: ["のき", "noun", ["eaves"]],
  綿布: ["めんぷ", "noun", ["cotton cloth", "linen"]],
  綿: ["めん", "noun", ["cotton"]],
  真珠貝: ["しんじゅがい", "noun", ["pearl oyster", "mother-of-pearl"]],
  貝: ["かい", "noun", ["shell", "shellfish"]],
  鉱石: ["こうせき", "noun", ["ore", "mineral"]],
  鉱: ["こう", "noun", ["ore", "mine"]],
  大滝: ["おおたき", "noun", ["waterfall", "cataract"]],
  滝: ["たき", "noun", ["waterfall"]],
  芦薈: ["ろかい", "noun", ["aloes"]],
  話題: ["わだい", "noun", ["topic", "byword", "subject"]],
  題: ["だい", "noun", ["topic", "subject"]],
  船舶: ["せんぱく", "noun", ["ships", "vessels"]],
  舶: ["はく", "noun", ["ship", "vessel"]],
  芳香: ["ほうこう", "noun", ["sweet fragrance", "aroma", "perfume"]],
  芳: ["ほう", "noun", ["fragrant"]],
  白堊: ["はくあ", "noun", ["chalk", "whitewash"]],
  堊: ["あ", "noun", ["chalk", "white earth"]],
  瀬戸: ["せと", "noun", ["pottery", "earthenware"]],
  瀬: ["せ", "noun", ["rapids", "shallows"]],
  陛下: ["へいか", "noun", ["Your Majesty", "His Majesty"]],
  陛: ["へい", "noun", ["imperial steps", "majesty"]],
  銑鉄: ["せんてつ", "noun", ["wrought iron", "pig iron"]],
  銑: ["せん", "noun", ["pig iron"]],
  印章: ["いんしょう", "noun", ["seal", "signet"]],
  章: ["しょう", "noun", ["seal", "chapter", "emblem"]],
  店: ["みせ", "noun", ["shop", "dealer", "seller"]],
  嬢: ["じょう", "noun", ["young lady", "damsel", "girl"]],
  紛糾: ["ふんきゅう", "noun", ["dissension", "dispute", "confusion"]],
  糾: ["きゅう", "verb", ["entangle", "examine"]],
  赤痢: ["せきり", "noun", ["dysentery"]],
  痢: ["り", "noun", ["dysentery", "diarrhea"]],
  停泊: ["ていはく", "noun", ["anchor", "stay in port"]],
  停: ["てい", "verb", ["stop", "halt"]],
  妥協: ["だきょう", "noun", ["compromise", "conform"]],
  妥: ["だ", "noun", ["gentle", "compromise"]],
  紹介: ["しょうかい", "noun", ["commend", "introduce"]],
  紹: ["しょう", "verb", ["introduce", "connect"]],
  鐃鉢: ["にょうはち", "noun", ["cymbal"]],
  鐃: ["にょう", "noun", ["cymbal", "bell"]],
  単: ["たん", "noun", ["mere", "simple", "single"]],
  博: ["はくす", "verb", ["win", "gain", "earn"]],
  検討: ["けんとう", "noun", ["examine", "test", "consider"]],
  検: ["けん", "verb", ["examine", "inspect"]],
  冗談: ["じょうだん", "noun", ["jesting", "joking"]],
  冗: ["じょう", "noun", ["superfluous", "jest"]],
};

const GLOSS_SURFACE_RE = /^(?:[\p{Script=Han}々]+|[\p{Script=Katakana}ー]+)$/u;

function toShinjitai(text) {
  let out = "";
  for (const ch of text) out += KYUJITAI_MAP[ch] ?? ch;
  return out;
}

function compactGloss(gloss) {
  const out = {
    l: gloss.lemma,
    p: gloss.pos,
    s: gloss.senses,
    src: gloss.source,
  };
  if (gloss.reading && gloss.reading !== gloss.lemma) out.r = gloss.reading;
  if (gloss.jisho && gloss.jisho !== gloss.lemma) out.j = gloss.jisho;
  if (gloss.note) out.n = gloss.note;
  return out;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function registerGlossSurface(map, surface, gloss) {
  if (!GLOSS_SURFACE_RE.test(surface)) return;
  const existing = map.get(surface);
  if (!existing || (existing.source === "note" && gloss.source !== "note")) {
    map.set(surface, gloss);
  }
}

export async function buildKougoGlossIndex() {
  const globalDict = new Map();
  const bookDicts = new Map();

  for (const book of bookNames) {
    const raw = await readFile(`src/data/${bookSlug(book)}.json`, "utf8");
    const parsed = JSON.parse(raw);
    const localDict = new Map();
    for (const [key, entry] of Object.entries(parsed.glosses ?? {})) {
      const clean = { ...entry, note: "" };
      const surface = key.split("|")[0];
      const candidates = [surface, toShinjitai(surface)];
      if (entry.lemma) {
        const stem = entry.lemma.replace(/[\u3040-\u309F]+$/u, "");
        if (stem) candidates.push(stem, toShinjitai(stem));
      }
      for (const candidate of candidates) {
        registerGlossSurface(localDict, candidate, clean);
        registerGlossSurface(globalDict, candidate, clean);
      }
    }
    bookDicts.set(book, localDict);
  }

  for (const [surface, [reading, pos, senses]] of Object.entries(
    KOUGO_EXTRA_GLOSSES,
  )) {
    const entry = {
      lemma: surface,
      reading,
      pos,
      senses,
      source: "jmdict",
      jisho: surface,
      note: "",
    };
    if (!globalDict.has(surface)) globalDict.set(surface, entry);
  }

  const surfaces = [...globalDict.keys()].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(surfaces.map(escapeRegex).join("|"), "gu");
  return {
    globalDict,
    bookDicts,
    pattern,
    tokenizer: await loadKougoTokenizer(),
  };
}

export function tokenizeKougoText(text, book, glossIndex, chapterGlosses) {
  const localDict = glossIndex.bookDicts?.get(book);
  const tokens = [];
  const spans = [];
  let cursor = 0;
  for (const match of text.matchAll(glossIndex.pattern)) {
    if (match.index > cursor) tokens.push(text.slice(cursor, match.index));
    const surface = match[0];
    const gloss = localDict?.get(surface) ?? glossIndex.globalDict.get(surface);
    if (gloss) {
      chapterGlosses[surface] ??= compactGloss(gloss);
      const token = [surface, surface];
      tokens.push(token);
      spans.push({ token, start: match.index, gloss });
    } else {
      tokens.push(surface);
    }
    cursor = match.index + surface.length;
  }
  if (cursor < text.length) tokens.push(text.slice(cursor));
  if (glossIndex.tokenizer) addKougoReadings(text, spans, glossIndex.tokenizer);
  return tokens;
}

export function parseKougo(text, counts, glossIndex) {
  const books = {};
  for (const line of text.trimEnd().split(/\r?\n/)) {
    const [edition, number, title, ref, body, extra] = line.split("\t");
    const book = bookNames[Number(number) - 1];
    const match = /^(\d+)[:.](\d+(?:,\d+)*)$/.exec(ref);
    if (
      edition !== "KG1955" ||
      !book ||
      !title ||
      !match ||
      !body?.trim() ||
      extra !== undefined
    )
      throw new Error(`Invalid Kōgo row at ${number} ${ref}`);
    let chapter = Number(match[1]);
    // The headings immediately before Psalms 25 and 48 repeat the prior chapter number.
    if (
      book === "Psalms" &&
      (ref === "24:0" || ref === "47:0") &&
      books[book]?.[chapter]?.heading
    )
      chapter++;
    const key = `${book} ${chapter}`;
    if (!counts[book]?.[chapter - 1]) throw new Error(`Unknown chapter ${key}`);
    books[book] ??= {};
    const chapters = books[book];
    chapters[chapter] ??= {
      id: "kougo",
      label: "口語訳",
      year: "1955",
      book: title,
      paragraphs: [[]],
      note: numberingNotes[key],
    };
    const data = chapters[chapter];
    const verses = data.paragraphs[0];
    const numbers = match[2].split(",").map(Number);
    let n = numbers[0];
    let end = numbers.at(-1);
    if (numbers.some((value, i) => value !== n + i))
      throw new Error(`Invalid range ${key}:${ref}`);
    if (n === 0 && book === "Psalms" && !data.heading && !verses.length) {
      data.heading = body;
      continue;
    }
    const previous = verses.at(-1);
    if (
      (key === "3 John 1" && n === 15) ||
      (key === "Revelation 12" && n === 18)
    ) {
      if (previous?.n !== n - 1 || previous.t.length !== 1)
        throw new Error(`Invalid ending in ${key}`);
      previous.t.push(body);
      continue;
    }
    if (key === "2 Corinthians 13") {
      if (n === 12) end = 13;
      if (n === 13) {
        n = 14;
        end = 14;
      }
    }
    if (n !== (previous?.end ?? previous?.n ?? 0) + 1)
      throw new Error(`Unexpected verse in ${key} at ${ref}`);
    verses.push(n === end ? { n, t: [body] } : { n, end, t: [body] });
  }
  for (const book of bookNames) {
    counts[book].forEach((count, i) => {
      const chapter = books[book]?.[i + 1];
      const last = chapter?.paragraphs[0].at(-1);
      if ((last?.end ?? last?.n) !== count)
        throw new Error(`Incomplete Kōgo chapter: ${book} ${i + 1}`);
      if (glossIndex) {
        const chapterGlosses = {};
        for (const verse of chapter.paragraphs[0]) {
          verse.t = verse.t.flatMap((part) =>
            tokenizeKougoText(part, book, glossIndex, chapterGlosses),
          );
        }
        if (chapter.heading) {
          chapter.headingTokens = tokenizeKougoText(
            chapter.heading,
            book,
            glossIndex,
            {},
          );
        }
        chapter.glosses = chapterGlosses;
      }
    });
  }
  return books;
}

async function loadSourceBytes() {
  try {
    const cached = await readFile(sourceCachePath);
    if (createHash("sha256").update(cached).digest("hex") === digest) {
      return cached;
    }
  } catch {}
  const response = await fetch(source);
  if (!response.ok) throw new Error(`Kōgo download failed: ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (createHash("sha256").update(bytes).digest("hex") !== digest)
    throw new Error(
      "The eKotoba source changed. Review the new transcription before updating its checksum.",
    );
  await mkdir(".dev-data", { recursive: true });
  await writeFile(sourceCachePath, bytes);
  return bytes;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const bytes = await loadSourceBytes();
  const counts = JSON.parse(
    await readFile("src/data/verse-counts.json", "utf8"),
  );
  const glossIndex = await buildKougoGlossIndex();
  const books = parseKougo(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    counts,
    glossIndex,
  );
  await mkdir(".dev-data", { recursive: true });
  await writeFile(".dev-data/kougo.json", JSON.stringify(books));
  console.log(`Prepared ${bookNames.length} glossed Kōgo books from ${source}`);
}

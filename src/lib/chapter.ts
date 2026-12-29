export type GlossSource = "jmdict" | "jmnedict" | "note";

export type Gloss = {
  lemma: string;
  reading: string;
  pos: string;
  senses: string[];
  source: GlossSource;
  jisho: string;
  note: string;
};

export type CompactGloss = {
  l: string;
  r?: string;
  p: string;
  s: string[];
  src: GlossSource;
  j?: string;
  n?: string;
};

export function expandGloss(entry: CompactGloss): Gloss {
  return {
    lemma: entry.l,
    reading: entry.r ?? entry.l,
    pos: entry.p,
    senses: entry.s,
    source: entry.src,
    jisho: entry.j ?? entry.l,
    note: entry.n ?? "",
  };
}

export type TextToken = { t: "text"; s: string };
export type WordToken = { t: "word"; s: string; r?: string; g: string };
export type NameToken = { t: "name"; s: string; g: string };
export type Token = TextToken | WordToken | NameToken;

// Compact wire representation serialized into static pages and lazy assets:
// - plain text: string
// - clickable word/name without ruby: [surface, glossKey]
// - clickable word with ruby: [surface, glossKey, ruby]
export type CompactToken =
  | string
  | [surface: string, glossKey: string]
  | [surface: string, glossKey: string, ruby: string];

export type Verse = { n: number; end?: number; tokens: Token[] };
export type CompactVerse = { n: number; end?: number; t: CompactToken[] };
export const translations = {
  KJV: "King James Version",
  BSB: "Berean Standard Bible",
} as const;
export type Translation = keyof typeof translations;

export type KjvVerse = { n: number; text: string };

export type Edition = {
  id: "taisho" | "meiji" | "kougo";
  label: string;
  year: string;
  book: string;
  paragraphs: Verse[][];
};

export type CompactEdition = {
  id: Edition["id"];
  label: string;
  year: string;
  book: string;
  paragraphs: CompactVerse[][];
};

export function toCompactEdition(edition: Edition): CompactEdition {
  return {
    id: edition.id,
    label: edition.label,
    year: edition.year,
    book: edition.book,
    paragraphs: edition.paragraphs.map((paragraph) =>
      paragraph.map((verse) => {
        const t: CompactToken[] = verse.tokens.map((token) => {
          if (token.t === "text") return token.s;
          if (token.t === "word" && token.r) return [token.s, token.g, token.r];
          return [token.s, token.g];
        });
        return verse.end !== undefined
          ? { n: verse.n, end: verse.end, t }
          : { n: verse.n, t };
      }),
    ),
  };
}

export type Chapter = {
  number: number;
  editions: Edition[];
  kjv: KjvVerse[];
};

export type Book = {
  book: string;
  chapters: Chapter[];
  glosses: Record<string, Gloss>;
};

const oldTestament = [
  "Genesis",
  "Exodus",
  "Leviticus",
  "Numbers",
  "Deuteronomy",
  "Joshua",
  "Judges",
  "Ruth",
  "1 Samuel",
  "2 Samuel",
  "1 Kings",
  "2 Kings",
  "1 Chronicles",
  "2 Chronicles",
  "Ezra",
  "Nehemiah",
  "Esther",
  "Job",
  "Psalms",
  "Proverbs",
  "Ecclesiastes",
  "Song of Solomon",
  "Isaiah",
  "Jeremiah",
  "Lamentations",
  "Ezekiel",
  "Daniel",
  "Hosea",
  "Joel",
  "Amos",
  "Obadiah",
  "Jonah",
  "Micah",
  "Nahum",
  "Habakkuk",
  "Zephaniah",
  "Haggai",
  "Zechariah",
  "Malachi",
] as const;
const newTestament = [
  "Matthew",
  "Mark",
  "Luke",
  "John",
  "Acts",
  "Romans",
  "1 Corinthians",
  "2 Corinthians",
  "Galatians",
  "Ephesians",
  "Philippians",
  "Colossians",
  "1 Thessalonians",
  "2 Thessalonians",
  "1 Timothy",
  "2 Timothy",
  "Titus",
  "Philemon",
  "Hebrews",
  "James",
  "1 Peter",
  "2 Peter",
  "1 John",
  "2 John",
  "3 John",
  "Jude",
  "Revelation",
] as const;
export const testaments = [
  { name: "Old Testament", books: oldTestament },
  { name: "New Testament", books: newTestament },
] as const;
export const bookNames = [...oldTestament, ...newTestament] as const;
export type BookName = (typeof bookNames)[number];

export function testamentFor(book: BookName) {
  return oldTestament.some((name) => name === book)
    ? testaments[0]
    : testaments[1];
}

export function bookTitle(book: BookName): string {
  const ordinal = ["", "First ", "Second ", "Third "][Number(book[0])] ?? "";
  const name = book.replace(/^[123] /, "");
  if (testamentFor(book) === testaments[0]) return `${ordinal}Book of ${name}`;
  if (book === "Acts") return "Acts of the Apostles";
  if (["Matthew", "Mark", "Luke", "John"].includes(book))
    return `Gospel of ${book}`;
  if (book === "Revelation") return "Revelation of John";
  if (["James", "Peter", "John", "Jude"].includes(name))
    return `${ordinal}Epistle of ${name}`;
  const article = ["Timothy", "Titus", "Philemon"].includes(name) ? "" : "the ";
  return `${ordinal}Epistle to ${article}${name}`;
}

export function bookSlug(book: BookName): string {
  return book.toLowerCase().replaceAll(" ", "-");
}

export function bookPath(book: BookName): string {
  return `/${bookSlug(book)}/`;
}

export type ChapterTarget = {
  book: BookName;
  chapter: number;
};

export function adjacentChapter(
  book: BookName,
  chapterNumber: number,
  verseCounts: Record<BookName, number[]>,
  direction: "previous" | "next",
): ChapterTarget | undefined {
  const chapters = verseCounts[book];
  if (direction === "previous") {
    if (chapterNumber > 1) return { book, chapter: chapterNumber - 1 };
    const prevIndex = bookNames.indexOf(book) - 1;
    if (prevIndex < 0) return undefined;
    const prevBook = bookNames[prevIndex];
    return { book: prevBook, chapter: verseCounts[prevBook].length };
  }
  if (chapterNumber < chapters.length) {
    return { book, chapter: chapterNumber + 1 };
  }
  const nextIndex = bookNames.indexOf(book) + 1;
  if (nextIndex >= bookNames.length) return undefined;
  return { book: bookNames[nextIndex], chapter: 1 };
}

export function chapterPath(book: BookName, chapterNumber: number): string {
  return book !== "John"
    ? `/${bookSlug(book)}/${chapterNumber}/`
    : `/${chapterNumber}/`;
}

export function chapterHref(
  book: BookName,
  chapterNumber: number,
  edition?: Edition["id"],
): string {
  const pathname = chapterPath(book, chapterNumber);
  if (process.env.NODE_ENV === "development" && edition === "kougo")
    return `${pathname}?ed=kougo`;
  return edition === "meiji" && testamentFor(book) === testaments[1]
    ? `${pathname}?ed=meiji`
    : pathname;
}

export function verseHash(verse: number): string {
  return verse === 1 ? "" : `#v${verse}`;
}

export type SearchJaVerse =
  | [verseNum: number, text: string]
  | [verseNum: number, text: string, endVerse: number];

export function findMatchingJaVerse(
  jaVerses: readonly SearchJaVerse[],
  verseNum: number,
): SearchJaVerse | undefined {
  let candidate: SearchJaVerse | undefined;
  for (const entry of jaVerses) {
    const start = entry[0];
    const end = entry[2] ?? start;
    if (verseNum >= start && verseNum <= end) return entry;
    if (start <= verseNum) {
      candidate = entry;
    } else {
      break;
    }
  }
  return candidate ?? jaVerses[0];
}

export type AlignedSecondaryVerses = {
  verses: CompactVerse[];
  continuedFrom?: number;
};

export function getAlignedSecondaryVerses(
  primaryVerse: CompactVerse,
  secondaryVerses: readonly CompactVerse[],
): AlignedSecondaryVerses {
  const primaryStart = primaryVerse.n;
  const primaryEnd = primaryVerse.end ?? primaryVerse.n;
  const overlapping: CompactVerse[] = [];

  for (const candidate of secondaryVerses) {
    const start = candidate.n;
    const end = candidate.end ?? candidate.n;
    if (start > primaryEnd) break;
    if (end >= primaryStart) overlapping.push(candidate);
  }

  if (
    overlapping.length === 1 &&
    overlapping[0].n < primaryStart &&
    (overlapping[0].end ?? overlapping[0].n) >= primaryStart
  ) {
    return { verses: [], continuedFrom: overlapping[0].n };
  }

  return { verses: overlapping };
}

// 1-to-1 kyūjitai / compatibility kanji -> shinjitai mapping (preserves string length for highlight indices)
export const KYUJITAI_MAP: Record<string, string> = {
  亞: "亜",
  惡: "悪",
  壓: "圧",
  圍: "囲",
  醫: "医",
  爲: "為",
  壹: "壱",
  隱: "隠",
  榮: "栄",
  營: "営",
  衞: "衛",
  驛: "駅",
  圓: "円",
  鹽: "塩",
  緣: "縁",
  艷: "艶",
  應: "応",
  歐: "欧",
  毆: "殴",
  櫻: "桜",
  奧: "奥",
  橫: "横",
  溫: "温",
  穩: "穏",
  假: "仮",
  價: "価",
  畫: "画",
  會: "会",
  壞: "壊",
  懷: "懐",
  繪: "絵",
  擴: "拡",
  殼: "殻",
  覺: "覚",
  學: "学",
  嶽: "岳",
  樂: "楽",
  勸: "勧",
  卷: "巻",
  歡: "歓",
  罐: "缶",
  觀: "観",
  關: "関",
  陷: "陥",
  顏: "顔",
  歸: "帰",
  氣: "気",
  龜: "亀",
  僞: "偽",
  戲: "戯",
  犧: "犠",
  舊: "旧",
  據: "拠",
  擧: "挙",
  峽: "峡",
  狹: "狭",
  鄕: "郷",
  曉: "暁",
  區: "区",
  驅: "駆",
  勳: "勲",
  薰: "薫",
  徑: "径",
  惠: "恵",
  溪: "渓",
  經: "経",
  繼: "継",
  莖: "茎",
  螢: "蛍",
  輕: "軽",
  雞: "鶏",
  藝: "芸",
  擊: "撃",
  缺: "欠",
  儉: "倹",
  劍: "剣",
  圈: "圏",
  檢: "検",
  權: "権",
  獻: "献",
  縣: "県",
  險: "険",
  顯: "顕",
  驗: "験",
  嚴: "厳",
  效: "効",
  廣: "広",
  恆: "恒",
  鑛: "鉱",
  號: "号",
  國: "国",
  黑: "黒",
  碎: "砕",
  濟: "済",
  齋: "斎",
  劑: "剤",
  雜: "雑",
  參: "参",
  慘: "惨",
  棧: "桟",
  蠶: "蚕",
  贊: "賛",
  讚: "賛",
  殘: "残",
  絲: "糸",
  齒: "歯",
  兒: "児",
  辭: "辞",
  濕: "湿",
  實: "実",
  寫: "写",
  釋: "釈",
  壽: "寿",
  收: "収",
  從: "従",
  澁: "渋",
  獸: "獣",
  縱: "縦",
  肅: "粛",
  處: "処",
  緖: "緒",
  敍: "叙",
  將: "将",
  獎: "奨",
  燒: "焼",
  稱: "称",
  證: "証",
  乘: "乗",
  剩: "剰",
  壤: "壌",
  孃: "嬢",
  條: "条",
  淨: "浄",
  狀: "状",
  疊: "畳",
  讓: "譲",
  釀: "醸",
  囑: "嘱",
  觸: "触",
  寢: "寝",
  愼: "慎",
  晉: "晋",
  眞: "真",
  盡: "尽",
  圖: "図",
  粹: "粋",
  醉: "酔",
  隨: "随",
  髓: "髄",
  數: "数",
  樞: "枢",
  瀨: "瀬",
  聲: "声",
  靜: "静",
  齊: "斉",
  攝: "摂",
  竊: "窃",
  專: "専",
  戰: "戦",
  淺: "浅",
  潛: "潜",
  纖: "繊",
  踐: "践",
  錢: "銭",
  禪: "禅",
  曾: "曽",
  雙: "双",
  壯: "壮",
  搜: "捜",
  插: "挿",
  巢: "巣",
  爭: "争",
  總: "総",
  聰: "聡",
  莊: "荘",
  裝: "装",
  騷: "騒",
  增: "増",
  臟: "臓",
  藏: "蔵",
  卽: "即",
  屬: "属",
  續: "続",
  墮: "堕",
  體: "体",
  對: "対",
  帶: "帯",
  滯: "滞",
  臺: "台",
  瀧: "滝",
  擇: "択",
  澤: "沢",
  單: "単",
  擔: "担",
  膽: "胆",
  團: "団",
  彈: "弾",
  斷: "断",
  癡: "痴",
  遲: "遅",
  晝: "昼",
  蟲: "虫",
  鑄: "鋳",
  廳: "庁",
  徵: "徴",
  聽: "聴",
  敕: "勅",
  鎭: "鎮",
  遞: "逓",
  鐵: "鉄",
  轉: "転",
  點: "点",
  傳: "伝",
  黨: "党",
  盜: "盗",
  燈: "灯",
  當: "当",
  鬪: "闘",
  德: "徳",
  獨: "独",
  讀: "読",
  屆: "届",
  繩: "縄",
  貳: "弐",
  腦: "脳",
  惱: "悩",
  霸: "覇",
  廢: "廃",
  拜: "拝",
  賣: "売",
  麥: "麦",
  發: "発",
  髮: "髪",
  拔: "抜",
  濱: "浜",
  晚: "晩",
  蠻: "蛮",
  祕: "秘",
  佛: "仏",
  拂: "払",
  變: "変",
  邊: "辺",
  辨: "弁",
  辯: "弁",
  瓣: "弁",
  寶: "宝",
  豐: "豊",
  沒: "没",
  飜: "翻",
  萬: "万",
  滿: "満",
  默: "黙",
  彌: "弥",
  藥: "薬",
  譯: "訳",
  與: "与",
  譽: "誉",
  搖: "揺",
  樣: "様",
  謠: "謡",
  遙: "遥",
  來: "来",
  賴: "頼",
  亂: "乱",
  覽: "覧",
  龍: "竜",
  兩: "両",
  獵: "猟",
  綠: "緑",
  壘: "塁",
  禮: "礼",
  勵: "励",
  戾: "戻",
  靈: "霊",
  齡: "齢",
  曆: "暦",
  歷: "歴",
  戀: "恋",
  爐: "炉",
  勞: "労",
  樓: "楼",
  錄: "録",
  灣: "湾",
  禱: "祈",
  敎: "教",
  步: "歩",
  郞: "郎",
  飮: "飲",
  餘: "余",
  神: "神",
  福: "福",
  祥: "祥",
  祈: "祈",
  祝: "祝",
  社: "社",
  祖: "祖",
  節: "節",
  者: "者",
  諸: "諸",
  都: "都",
  視: "視",
  謹: "謹",
  稻: "稲",
  悅: "悦",
  閱: "閲",
  黃: "黄",
  渴: "渇",
  舉: "挙",
  挾: "挟",
  劒: "剣",
  劔: "剣",
  敘: "叙",
  穗: "穂",
  舖: "舗",
  餠: "餅",
  豫: "予",
  鄰: "隣",
  淚: "涙",
  隸: "隷",
  鍊: "錬",
  祿: "禄",
  窗: "窓",
  脫: "脱",
  舍: "舎",
  虛: "虚",
  說: "説",
  銳: "鋭",
  巖: "巌",
  戶: "戸",
  麵: "麺",
  // Historical kana (1-to-1)
  ゐ: "い",
  ゑ: "え",
};

function normalizeChar1to1(ch: string): string {
  const code = ch.charCodeAt(0);
  // Katakana -> Hiragana
  if (code >= 0x30a1 && code <= 0x30f6) {
    const hira = String.fromCharCode(code - 0x60);
    return KYUJITAI_MAP[hira] ?? hira;
  }
  // Full-width ASCII (！..～) -> Half-width ASCII
  if (code >= 0xff01 && code <= 0xff5e) {
    return String.fromCharCode(code - 0xfee0).toLowerCase();
  }
  return KYUJITAI_MAP[ch] ?? ch;
}

/** Normalize full-width ASCII, katakana->hiragana, historical kana (ゐ/ゑ), and kyūjitai->shinjitai while preserving character length for highlight alignment. */
export function normalizeForHighlight(text: string): string {
  const lower = text.toLowerCase();
  let out = "";
  for (let i = 0; i < lower.length; i++) {
    out += normalizeChar1to1(lower[i]);
  }
  return out;
}

export function normalizeJapaneseSearch(text: string): string {
  return normalizeForHighlight(text).replace(/[\s\u3000.・]/g, "");
}

// Search assets are immutable. Cache each chapter on first use, keeping
// separate caches for surface text, readings and English translations.
export function cacheChapterText<T>(normalize: (verse: T) => string) {
  const cache = new WeakMap<readonly T[], readonly string[]>();
  return (verses: readonly T[]) => {
    let texts = cache.get(verses);
    if (!texts) {
      texts = verses.map(normalize);
      cache.set(verses, texts);
    }
    return texts;
  };
}

export function splitSearchTerms(query: string): string[] {
  return query
    .trim()
    .split(/[\s\u3000]+/)
    .filter(Boolean);
}

export type ParsedEnglishQuery = {
  phrases: string[];
  words: string[];
  highlightTerms: string[];
  phraseRegexes: RegExp[];
  wordRegexes: RegExp[];
};

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function boundaryRegex(term: string): RegExp {
  const escaped = escapeRegExp(term);
  const start = /^[a-z0-9]/.test(term) ? "\\b" : "";
  const end = /[a-z0-9]$/.test(term) ? "\\b" : "";
  return new RegExp(`${start}${escaped}${end}`);
}

/** Parse an English search query, extracting quoted phrases ("...") and unquoted words. */
export function parseEnglishSearchQuery(query: string): ParsedEnglishQuery {
  const phrases: string[] = [];
  const remainder = query.replace(
    /["“”]([^"“”]+)["“”]/g,
    (_, inner: string) => {
      const cleaned = inner.trim().toLowerCase();
      if (cleaned) phrases.push(cleaned);
      return " ";
    },
  );
  const words = splitSearchTerms(remainder)
    .map((term) => term.replace(/^["“”]+|["“”]+$/g, "").toLowerCase())
    .filter(Boolean);
  const highlightTerms = [...phrases, ...words];
  return {
    phrases,
    words,
    highlightTerms,
    phraseRegexes: phrases.map(boundaryRegex),
    wordRegexes: words.map(boundaryRegex),
  };
}

/**
 * Score a lowercased English verse against a parsed query:
 * - 2: all phrases & words match on word boundaries
 * - 1: all phrases match (exact substring) & all words match as substrings
 * - 0: no match
 */
export function matchEnglishVerse(
  lowerText: string,
  parsed: ParsedEnglishQuery,
): 0 | 1 | 2 {
  if (parsed.phrases.length === 0 && parsed.words.length === 0) return 0;
  for (const phrase of parsed.phrases) {
    if (!lowerText.includes(phrase)) return 0;
  }
  for (const word of parsed.words) {
    if (!lowerText.includes(word)) return 0;
  }
  const exactPhrases = parsed.phraseRegexes.every((re) => re.test(lowerText));
  const exactWords = parsed.wordRegexes.every((re) => re.test(lowerText));
  return exactPhrases && exactWords ? 2 : 1;
}

export type ParsedReference = {
  book: BookName;
  chapter: number;
  verse?: number;
};

const REFERENCE_ALIASES: Record<string, BookName> = {
  gen: "Genesis",
  ge: "Genesis",
  gn: "Genesis",
  ex: "Exodus",
  exo: "Exodus",
  exod: "Exodus",
  lev: "Leviticus",
  lv: "Leviticus",
  num: "Numbers",
  nm: "Numbers",
  deut: "Deuteronomy",
  dt: "Deuteronomy",
  josh: "Joshua",
  judg: "Judges",
  jdg: "Judges",
  "1sam": "1 Samuel",
  "2sam": "2 Samuel",
  "1kgs": "1 Kings",
  "2kgs": "2 Kings",
  "1ki": "1 Kings",
  "2ki": "2 Kings",
  "1chr": "1 Chronicles",
  "2chr": "2 Chronicles",
  "1chron": "1 Chronicles",
  "2chron": "2 Chronicles",
  neh: "Nehemiah",
  est: "Esther",
  ps: "Psalms",
  psa: "Psalms",
  psalm: "Psalms",
  prov: "Proverbs",
  prv: "Proverbs",
  eccl: "Ecclesiastes",
  ecc: "Ecclesiastes",
  song: "Song of Solomon",
  sos: "Song of Solomon",
  isa: "Isaiah",
  jer: "Jeremiah",
  lam: "Lamentations",
  ezek: "Ezekiel",
  eze: "Ezekiel",
  dan: "Daniel",
  hos: "Hosea",
  obad: "Obadiah",
  mic: "Micah",
  nah: "Nahum",
  hab: "Habakkuk",
  zeph: "Zephaniah",
  hag: "Haggai",
  zech: "Zechariah",
  mal: "Malachi",
  matt: "Matthew",
  mt: "Matthew",
  mk: "Mark",
  mrk: "Mark",
  lk: "Luke",
  luk: "Luke",
  jn: "John",
  joh: "John",
  rom: "Romans",
  rm: "Romans",
  "1cor": "1 Corinthians",
  "2cor": "2 Corinthians",
  gal: "Galatians",
  eph: "Ephesians",
  phil: "Philippians",
  php: "Philippians",
  col: "Colossians",
  "1thes": "1 Thessalonians",
  "2thes": "2 Thessalonians",
  "1thess": "1 Thessalonians",
  "2thess": "2 Thessalonians",
  "1tim": "1 Timothy",
  "2tim": "2 Timothy",
  tit: "Titus",
  philem: "Philemon",
  phm: "Philemon",
  heb: "Hebrews",
  jas: "James",
  jam: "James",
  "1pet": "1 Peter",
  "2pet": "2 Peter",
  "1pt": "1 Peter",
  "2pt": "2 Peter",
  "1jn": "1 John",
  "2jn": "2 John",
  "3jn": "3 John",
  rev: "Revelation",
  apoc: "Revelation",
  // Modern / shinjitai Japanese aliases (stored normalized: hiragana + shinjitai)
  創世: "Genesis",
  出えじぷと: "Exodus",
  詩編: "Psalms",
  伝道の書: "Ecclesiastes",
  伝道之書: "Ecclesiastes",
  またい伝: "Matthew",
  またいによる福音書: "Matthew",
  またい: "Matthew",
  まるこ伝: "Mark",
  まるこによる福音書: "Mark",
  まるこ: "Mark",
  るか伝: "Luke",
  るかによる福音書: "Luke",
  るか: "Luke",
  よはね伝: "John",
  よはねによる福音書: "John",
  よはね: "John",
  使徒言行録: "Acts",
  使徒行伝: "Acts",
  ろーま: "Romans",
  ろま: "Romans",
  ろーま書: "Romans",
  ろま書: "Romans",
  ろーま人への手紙: "Romans",
  ろま人への手紙: "Romans",
  こりんと前書: "1 Corinthians",
  こりんと第一: "1 Corinthians",
  こりんと人への第一の手紙: "1 Corinthians",
  "1こりんと": "1 Corinthians",
  第1こりんと: "1 Corinthians",
  こりんと後書: "2 Corinthians",
  こりんと第二: "2 Corinthians",
  こりんと人への第二の手紙: "2 Corinthians",
  "2こりんと": "2 Corinthians",
  第2こりんと: "2 Corinthians",
  がらてや書: "Galatians",
  がらてや人への手紙: "Galatians",
  えぺそ書: "Ephesians",
  えぺそ人への手紙: "Ephesians",
  えふぇそ人への手紙: "Ephesians",
  ぴりぴ書: "Philippians",
  ぴりぴ人への手紙: "Philippians",
  ふぃりぴ人への手紙: "Philippians",
  ころさい書: "Colossians",
  ころさい人への手紙: "Colossians",
  てさろにけ前書: "1 Thessalonians",
  てさろにけ人への第一の手紙: "1 Thessalonians",
  "1てさろにけ": "1 Thessalonians",
  てさろにけ後書: "2 Thessalonians",
  てさろにけ人への第二の手紙: "2 Thessalonians",
  "2てさろにけ": "2 Thessalonians",
  てもて前書: "1 Timothy",
  てもてへの第一の手紙: "1 Timothy",
  "1てもて": "1 Timothy",
  てもて後書: "2 Timothy",
  てもてへの第二の手紙: "2 Timothy",
  "2てもて": "2 Timothy",
  てとす書: "Titus",
  てとすへの手紙: "Titus",
  ぴれもん書: "Philemon",
  ぴれもんへの手紙: "Philemon",
  ふぃれもんへの手紙: "Philemon",
  へぶる書: "Hebrews",
  へぶる人への手紙: "Hebrews",
  へぶらい人への手紙: "Hebrews",
  やこぶ書: "James",
  やこぶの手紙: "James",
  ぺてろ前書: "1 Peter",
  ぺてろの第一の手紙: "1 Peter",
  "1ぺてろ": "1 Peter",
  ぺてろ後書: "2 Peter",
  ぺてろの第二の手紙: "2 Peter",
  "2ぺてろ": "2 Peter",
  よはね第一: "1 John",
  よはねの第一の手紙: "1 John",
  "1よはね": "1 John",
  第一よはね: "1 John",
  よはね第二: "2 John",
  よはねの第二の手紙: "2 John",
  "2よはね": "2 John",
  第二よはね: "2 John",
  よはね第三: "3 John",
  よはねの第三の手紙: "3 John",
  "3よはね": "3 John",
  第三よはね: "3 John",
  ゆだ書: "Jude",
  ゆだの手紙: "Jude",
  黙示録: "Revelation",
  よはねの黙示録: "Revelation",
};

function toAsciiDigits(input: string): string {
  return input
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[：]/g, ":")
    .replace(/[－–—〜～]/g, "-");
}

function resolveBookName(
  rawBook: string,
  japaneseBookNames?: Partial<Record<BookName, string>>,
): BookName | undefined {
  const key = normalizeJapaneseSearch(rawBook);
  if (!key) return undefined;

  const alias = REFERENCE_ALIASES[key];
  if (alias) return alias;

  // 1. Exact match on English, Japanese, modern Japanese, or Meiji book name
  const exact = bookNames.find((name) => {
    if (normalizeJapaneseSearch(name) === key) return true;
    const ja = japaneseBookNames?.[name];
    if (ja && normalizeJapaneseSearch(ja) === key) return true;
    const modern = modernJapaneseBookNames[name];
    if (modern && normalizeJapaneseSearch(modern) === key) return true;
    const meiji = meijiBookNames[name];
    if (meiji && normalizeJapaneseSearch(meiji) === key) return true;
    return false;
  });
  if (exact) return exact;

  if (key.length >= 2) {
    // 2. Prefix match (e.g. "ヨハネ" -> "ヨハネ傳福音書", "gen" -> "Genesis", "1cor" -> "1 Corinthians")
    return bookNames.find((name) => {
      if (normalizeJapaneseSearch(name).startsWith(key)) return true;
      const ja = japaneseBookNames?.[name];
      if (ja && normalizeJapaneseSearch(ja).startsWith(key)) return true;
      const modern = modernJapaneseBookNames[name];
      if (modern && normalizeJapaneseSearch(modern).startsWith(key))
        return true;
      const meiji = meijiBookNames[name];
      if (meiji && normalizeJapaneseSearch(meiji).startsWith(key)) return true;
      return false;
    });
  }

  return undefined;
}

export function parseVerseReference(
  rawQuery: string,
  verseCounts: Record<BookName, number[]>,
  japaneseBookNames?: Partial<Record<BookName, string>>,
): ParsedReference | null {
  const normalized = toAsciiDigits(rawQuery.trim());
  if (!normalized) return null;

  // Match Japanese 章/篇/節 notation: e.g. 創世記1章1節, ヨハネ3章16-17節, 詩篇23篇, 創世記第1章1節
  const jaMatch = normalized.match(
    /^([1-3]?\s*[^\d:]+?)\s*第?\s*(\d+)\s*[章篇編](?:\s*(\d+)(?:\s*-\s*(\d+))?\s*節?)?$/,
  );

  // Match standard notation with optional verse range:
  // "<book> <chapter>[:<verse>[-<endVerse>]]" or "<book> <verse>-<endVerse>" (for single-chapter books)
  const stdMatch = jaMatch
    ? null
    : normalized.match(
        /^([1-3]?\s*[^\d:]+?)\s*(\d+)(?:\s*[:.\s]\s*(\d+)(?:\s*-\s*(\d+))?|(?:\s*-\s*(\d+)))?$/,
      );

  const match = jaMatch ?? stdMatch;
  if (!match) return null;

  const rawBook = match[1];
  const firstNum = Number(match[2]);
  const explicitVerse = match[3] ? Number(match[3]) : undefined;
  const rangeEndAfterVerse = match[4] ? Number(match[4]) : undefined;
  const rangeEndAfterFirst =
    !jaMatch && match[5] ? Number(match[5]) : undefined;

  if (!Number.isInteger(firstNum) || firstNum < 1) return null;
  if (
    explicitVerse !== undefined &&
    (!Number.isInteger(explicitVerse) || explicitVerse < 1)
  ) {
    return null;
  }

  const book = resolveBookName(rawBook, japaneseBookNames);
  if (!book) return null;

  const counts = verseCounts[book];
  if (!counts) return null;

  // Single-chapter books (Obadiah, Philemon, 2 John, 3 John, Jude):
  // e.g. "Jude 4" or "Jude 4-6" -> chapter 1, verse 4
  if (counts.length === 1 && explicitVerse === undefined && !jaMatch) {
    if (firstNum > counts[0]) return null;
    if (rangeEndAfterFirst !== undefined && rangeEndAfterFirst < firstNum) {
      return null;
    }
    return { book, chapter: 1, verse: firstNum };
  }

  // Standard multi-chapter book (or explicit chapter:verse on single-chapter book)
  if (rangeEndAfterFirst !== undefined) return null;
  const chapter = firstNum;
  const verse = explicitVerse;
  if (chapter > counts.length) return null;
  if (verse !== undefined) {
    if (verse > counts[chapter - 1]) return null;
    if (rangeEndAfterVerse !== undefined && rangeEndAfterVerse < verse) {
      return null;
    }
  }

  return verse !== undefined ? { book, chapter, verse } : { book, chapter };
}

/** Modern / shinjitai Japanese book names where they differ from classical Taishō/Meiji titles. */
export const modernJapaneseBookNames: Partial<Record<BookName, string>> = {
  Ecclesiastes: "伝道の書",
  Matthew: "マタイによる福音書",
  Mark: "マルコによる福音書",
  Luke: "ルカによる福音書",
  John: "ヨハネによる福音書",
  Acts: "使徒言行録",
  Romans: "ローマ人への手紙",
  "1 Corinthians": "コリント人への第一の手紙",
  "2 Corinthians": "コリント人への第二の手紙",
  Galatians: "ガラテヤ人への手紙",
  Ephesians: "エペソ人への手紙",
  Philippians: "ピリピ人への手紙",
  Colossians: "コロサイ人への手紙",
  "1 Thessalonians": "テサロニケ人への第一の手紙",
  "2 Thessalonians": "テサロニケ人への第二の手紙",
  "1 Timothy": "テモテへの第一の手紙",
  "2 Timothy": "テモテへの第二の手紙",
  Titus: "テトスへの手紙",
  Philemon: "ピレモンへの手紙",
  Hebrews: "ヘブル人への手紙",
  James: "ヤコブの手紙",
  "1 Peter": "ペテロの第一の手紙",
  "2 Peter": "ペテロの第二の手紙",
  "1 John": "ヨハネの第一の手紙",
  "2 John": "ヨハネの第二の手紙",
  "3 John": "ヨハネの第三の手紙",
  Jude: "ユダの手紙",
  Revelation: "ヨハネの黙示録",
};

/** Meiji (1880) New Testament kanji book titles for search and display. */
export const meijiBookNames: Partial<Record<BookName, string>> = {
  Matthew: "馬太傳福音書",
  Mark: "馬可傳福音書",
  Luke: "路加傳福音書",
  John: "約翰傳福音書",
  Acts: "使徒行傳",
  Romans: "羅馬書",
  "1 Corinthians": "哥林多前書",
  "2 Corinthians": "哥林多後書",
  Galatians: "加拉太書",
  Ephesians: "以弗所書",
  Philippians: "腓立比書",
  Colossians: "哥羅西書",
  "1 Thessalonians": "帖撒羅尼迦前書",
  "2 Thessalonians": "帖撒羅尼迦後書",
  "1 Timothy": "提摩太前書",
  "2 Timothy": "提摩太後書",
  Titus: "提多書",
  Philemon: "腓利門書",
  Hebrews: "希伯來書",
  James: "雅各書",
  "1 Peter": "彼得前書",
  "2 Peter": "彼得後書",
  "1 John": "約翰第一書",
  "2 John": "約翰第二書",
  "3 John": "約翰第三書",
  Jude: "猶太書",
  Revelation: "約翰默示録",
};

export type ChapterPageData = {
  book: BookName;
  chapterNumber: number;
  chapterCount: number;
  edition: CompactEdition;
  preview?: CompactEdition & {
    heading?: string;
    headingTokens?: CompactToken[];
    note?: string;
    glosses?: Record<string, CompactGloss>;
  };
  hasEditions: boolean;
  hasStudyAids: boolean;
  kjv: string[];
  previous?: ChapterTarget;
  next?: ChapterTarget;
};

export function isClickable(token: Token): token is WordToken | NameToken {
  return token.t === "word" || token.t === "name";
}

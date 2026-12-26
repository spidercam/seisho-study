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

export function normalizeJapaneseSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s\u3000.]/g, "")
    .replace(/[\u30A1-\u30F6]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0x60),
    );
}

/** Normalize full-width digits/punctuation and katakana->hiragana while preserving character length for highlight alignment. */
export function normalizeForHighlight(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u30A1-\u30F6]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0x60),
    );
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
  ろーま: "Romans",
  ろま: "Romans",
};

function toAsciiDigits(input: string): string {
  return input
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[：]/g, ":");
}

export function parseVerseReference(
  rawQuery: string,
  verseCounts: Record<BookName, number[]>,
  japaneseBookNames?: Partial<Record<BookName, string>>,
): ParsedReference | null {
  const normalized = toAsciiDigits(rawQuery.trim());
  if (!normalized) return null;

  // Match "<book> <chapter>[:<verse>]" or "<book><chapter>[:<verse>]" (for Japanese)
  const match = normalized.match(
    /^([1-3]?\s*[^\d:]+?)\s*(\d+)(?:\s*[:.\s]\s*(\d+))?$/,
  );
  if (!match) return null;

  const [, rawBook, rawChapter, rawVerse] = match;
  const chapter = Number(rawChapter);
  const verse = rawVerse ? Number(rawVerse) : undefined;
  if (!Number.isInteger(chapter) || chapter < 1) return null;
  if (verse !== undefined && (!Number.isInteger(verse) || verse < 1)) {
    return null;
  }

  const key = normalizeJapaneseSearch(rawBook);
  if (!key) return null;

  let book: BookName | undefined = REFERENCE_ALIASES[key];

  if (!book) {
    // 1. Exact match on English, Japanese, or Meiji book name
    book = bookNames.find((name) => {
      if (normalizeJapaneseSearch(name) === key) return true;
      const ja = japaneseBookNames?.[name];
      if (ja && normalizeJapaneseSearch(ja) === key) return true;
      const meiji = meijiBookNames[name];
      if (meiji && normalizeJapaneseSearch(meiji) === key) return true;
      return false;
    });
  }

  if (!book && key.length >= 2) {
    // 2. Prefix match (e.g. "ヨハネ" -> "ヨハネ傳福音書", "gen" -> "Genesis", "1cor" -> "1 Corinthians")
    book = bookNames.find((name) => {
      if (normalizeJapaneseSearch(name).startsWith(key)) return true;
      const ja = japaneseBookNames?.[name];
      if (ja && normalizeJapaneseSearch(ja).startsWith(key)) return true;
      const meiji = meijiBookNames[name];
      if (meiji && normalizeJapaneseSearch(meiji).startsWith(key)) return true;
      return false;
    });
  }

  if (!book) return null;

  const counts = verseCounts[book];
  if (!counts || chapter > counts.length) return null;
  if (verse !== undefined && verse > counts[chapter - 1]) return null;

  return verse !== undefined ? { book, chapter, verse } : { book, chapter };
}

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

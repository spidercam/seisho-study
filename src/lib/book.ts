import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import japaneseNames from "@/data/japanese-book-names.json";
import {
  adjacentChapter,
  type Book,
  type BookName,
  bookSlug,
  type ChapterPageData,
  toCompactEdition,
} from "@/lib/chapter";

// Load verse counts once from the tiny 4 KB manifest instead of eagerly
// parsing all 66 books (46 MB of JSON) at module import time.
let verseCountsCache: Record<BookName, number[]> | undefined;
// Each export worker processes groups of adjacent chapters. Keep recent books
// for overlapping groups without retaining the entire parsed corpus per worker.
const MAX_CACHED_BOOKS = 4;
const bookCache = new Map<BookName, Book>();

let previewBooks:
  | Record<BookName, Record<number, ChapterPageData["preview"]>>
  | undefined;
let previewMtimeMs: number | undefined;
let warnedMissingPreview = false;

function getPreview(book: BookName, chapter: number) {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.NEXT_PUBLIC_ENABLE_KOUGO !== "true"
  )
    return;
  const filePath = join(process.cwd(), ".dev-data/kougo.json");
  let mtimeMs: number;
  try {
    mtimeMs = statSync(filePath).mtimeMs;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      if (!warnedMissingPreview) {
        warnedMissingPreview = true;
        console.warn(
          `[seisho-study] NEXT_PUBLIC_ENABLE_KOUGO is enabled, but ${filePath} was not found. Run "pnpm prepare:kougo" to generate Kōgo preview data.`,
        );
      }
      return undefined;
    }
    throw error;
  }
  warnedMissingPreview = false;
  if (!previewBooks || previewMtimeMs !== mtimeMs) {
    previewBooks = JSON.parse(readFileSync(filePath, "utf8"));
    previewMtimeMs = mtimeMs;
  }
  return previewBooks?.[book][chapter];
}

export function getVerseCounts(): Record<BookName, number[]> {
  if (!verseCountsCache) {
    verseCountsCache = JSON.parse(
      readFileSync(join(process.cwd(), "src/data/verse-counts.json"), "utf8"),
    ) as Record<BookName, number[]>;
  }
  return verseCountsCache;
}

function getBook(name: BookName): Book {
  let book = bookCache.get(name);
  if (!book) {
    const file = join(process.cwd(), "src/data", `${bookSlug(name)}.json`);
    book = JSON.parse(readFileSync(file, "utf8")) as Book;
    if (bookCache.size >= MAX_CACHED_BOOKS) {
      const oldest = bookCache.keys().next();
      if (!oldest.done) bookCache.delete(oldest.value);
    }
  } else {
    bookCache.delete(name);
  }
  bookCache.set(name, book);
  return book;
}

export function getChapterNumbers(name: BookName): number[] {
  const count = getVerseCounts()[name].length;
  return Array.from({ length: count }, (_, index) => index + 1);
}

export function getJapaneseBookTitle(name: BookName): string {
  return japaneseNames[name];
}

export function getChapterFirstVerse(
  name: BookName,
  chapterNumber: number,
): { ja: string; en: string } | undefined {
  const book = getBook(name);
  const chapter = book.chapters.find((item) => item.number === chapterNumber);
  if (!chapter) return undefined;
  const firstJaVerse = chapter.editions[0]?.paragraphs[0]?.[0];
  const ja = firstJaVerse
    ? firstJaVerse.tokens.map((token) => token.s).join("")
    : "";
  const en = chapter.kjv[0]?.text ?? "";
  return { ja, en };
}

/**
 * Return only the default Japanese edition and KJV verses for one chapter in
 * compact wire format. Glosses, Meiji NT editions, BSB text, and verse counts
 * are loaded lazily from cached static assets to minimize HTML/RSC payloads.
 */
export function getChapterPageData(
  name: BookName,
  chapterNumber: number,
): ChapterPageData | undefined {
  const book = getBook(name);
  const chapter = book.chapters.find((item) => item.number === chapterNumber);
  if (!chapter) return undefined;

  const primaryEdition = chapter.editions[0];
  const hasStudyAids = primaryEdition.paragraphs.some((paragraph) =>
    paragraph.some((verse) =>
      verse.tokens.some(
        (token) => token.t !== "text" && Boolean(book.glosses[token.g]),
      ),
    ),
  );
  const verseCounts = getVerseCounts();

  return {
    book: name,
    chapterNumber: chapter.number,
    chapterCount: book.chapters.length,
    edition: toCompactEdition(primaryEdition),
    preview: getPreview(name, chapterNumber),
    hasEditions: chapter.editions.length > 1,
    hasStudyAids,
    kjv: chapter.kjv.map((verse) => verse.text),
    previous: adjacentChapter(name, chapter.number, verseCounts, "previous"),
    next: adjacentChapter(name, chapter.number, verseCounts, "next"),
  };
}

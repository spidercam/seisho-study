import {
  type BookName,
  bookSlug,
  type CompactEdition,
  type CompactGloss,
  expandGloss,
  type Gloss,
  type SearchJaVerse,
} from "@/lib/chapter";
import { withBasePath } from "@/lib/site";

function assetUrl(path: string): string {
  return withBasePath(path);
}

const glossCache = new Map<string, Promise<Record<string, Gloss>>>();
const meijiCache = new Map<string, Promise<CompactEdition>>();
const bsbCache = new Map<string, Promise<string[][]>>();
let verseCountsPromise: Promise<Record<BookName, number[]>> | undefined;

export function loadChapterGlosses(
  book: BookName,
  chapterNumber: number,
): Promise<Record<string, Gloss>> {
  const key = `${bookSlug(book)}/${chapterNumber}`;
  let pending = glossCache.get(key);
  if (!pending) {
    pending = fetch(assetUrl(`/data/g/${key}.json`))
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load glosses (${res.status})`);
        return res.json() as Promise<Record<string, CompactGloss>>;
      })
      .then((compact) => {
        const expanded: Record<string, Gloss> = {};
        for (const [glossKey, entry] of Object.entries(compact)) {
          expanded[glossKey] = expandGloss(entry);
        }
        return expanded;
      })
      .catch((error) => {
        glossCache.delete(key);
        throw error;
      });
    glossCache.set(key, pending);
  }
  return pending;
}

export function loadMeijiEdition(
  book: BookName,
  chapterNumber: number,
): Promise<CompactEdition> {
  const key = `${bookSlug(book)}/${chapterNumber}`;
  let pending = meijiCache.get(key);
  if (!pending) {
    pending = fetch(assetUrl(`/data/m/${key}.json`))
      .then((res) => {
        if (!res.ok)
          throw new Error(`Failed to load Meiji edition (${res.status})`);
        return res.json() as Promise<CompactEdition>;
      })
      .catch((error) => {
        meijiCache.delete(key);
        throw error;
      });
    meijiCache.set(key, pending);
  }
  return pending;
}

export function loadBookBsb(book: BookName): Promise<string[][]> {
  const slug = bookSlug(book);
  let pending = bsbCache.get(slug);
  if (!pending) {
    pending = fetch(assetUrl(`/data/b/${slug}.json`))
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load BSB (${res.status})`);
        return res.json() as Promise<string[][]>;
      })
      .catch((error) => {
        bsbCache.delete(slug);
        throw error;
      });
    bsbCache.set(slug, pending);
  }
  return pending;
}

export function loadVerseCounts(): Promise<Record<BookName, number[]>> {
  if (!verseCountsPromise) {
    verseCountsPromise = import("@/data/verse-counts.json").then(
      (mod) => mod.default as Record<BookName, number[]>,
    );
  }
  return verseCountsPromise;
}

export type WordIndex = [
  lemma: string,
  dictionaryReading: string,
  spelling: string,
  reading: string,
  references: number[],
][];

export type SearchBucketKey = "nt" | "ot1" | "ot2" | "ot3" | "ot4";
export type EnglishFile = `${"kjv" | "bsb"}-${SearchBucketKey}`;
export type JapaneseFile = `ja-${SearchBucketKey}` | "nt-meiji";
export type ReadingFile = `${SearchBucketKey}-readings`;
export type WordFile = `words-${SearchBucketKey | "nt-meiji"}`;
export type SearchFiles = Record<EnglishFile, [number, string[][]][]> &
  Record<JapaneseFile | ReadingFile, [number, SearchJaVerse[][]][]> &
  Record<WordFile, WordIndex>;

type FileName = keyof SearchFiles;
const searchCache: Partial<{ [K in FileName]: Promise<SearchFiles[K]> }> = {};

async function fetchIndex<K extends FileName>(
  name: K,
  allowCompression: boolean,
): Promise<SearchFiles[K]> {
  const compressed =
    allowCompression && typeof DecompressionStream !== "undefined";
  const path = `/data/search/${name}.json${compressed ? ".gz" : ""}`;
  const response = await fetch(assetUrl(path));
  if (!response.ok)
    throw new Error(`Failed to load ${name} (${response.status})`);
  if (!compressed) return response.json();

  // Some hosts already decode .gz responses via Content-Encoding.
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return new Response(bytes).json();
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).json();
}

export function loadSearchFile<K extends FileName>(
  name: K,
  allowCompression: boolean,
): Promise<SearchFiles[K]> {
  const cached = searchCache[name];
  if (cached) return cached;
  const pending = fetchIndex(name, allowCompression).catch((error) => {
    delete searchCache[name];
    throw error;
  });
  Object.assign(searchCache, { [name]: pending });
  return pending;
}

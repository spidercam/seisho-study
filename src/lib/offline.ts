import {
  type BookName,
  bookNames,
  bookSlug,
  chapterPath,
  testamentFor,
  testaments,
} from "@/lib/chapter";
import { withBasePath } from "@/lib/site";

const PINNED_CACHE_NAME = "seisho-study-pinned-v1";
const OFFLINE_BOOKS_KEY = "seisho-study-offline-books-v1";

export type OfflineProgress = {
  done: number;
  total: number;
};

export function isOfflineCacheSupported(): boolean {
  return typeof window !== "undefined" && "caches" in window;
}

export function readOfflineBooks(): BookName[] {
  try {
    const raw = localStorage.getItem(OFFLINE_BOOKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (name): name is BookName =>
        typeof name === "string" &&
        (bookNames as readonly string[]).includes(name),
    );
  } catch {
    return [];
  }
}

function writeOfflineBooks(books: BookName[]) {
  try {
    localStorage.setItem(OFFLINE_BOOKS_KEY, JSON.stringify(books));
  } catch {
    // Storage unavailable
  }
}

export function buildBookOfflineUrls(
  book: BookName,
  chapterCount: number,
): string[] {
  const slug = bookSlug(book);
  const isNt = testamentFor(book) === testaments[1];
  const urls: string[] = [withBasePath(`/data/b/${slug}.json`)];

  for (let ch = 1; ch <= chapterCount; ch++) {
    urls.push(withBasePath(chapterPath(book, ch)));
    urls.push(withBasePath(`/data/g/${slug}/${ch}.json`));
    urls.push(withBasePath(`/data/context/${slug}/${ch}.json`));
    if (isNt) {
      urls.push(withBasePath(`/data/m/${slug}/${ch}.json`));
    }
  }
  return urls;
}

export async function downloadBooksOffline(
  books: readonly BookName[],
  verseCounts: Record<BookName, number[]>,
  onProgress?: (progress: OfflineProgress) => void,
  signal?: AbortSignal,
): Promise<BookName[]> {
  if (!isOfflineCacheSupported()) {
    throw new Error("Offline storage is unavailable in this browser.");
  }

  const cache = await caches.open(PINNED_CACHE_NAME);
  const entries = books.map((book) => ({
    book,
    urls: buildBookOfflineUrls(book, verseCounts[book].length),
  }));
  const allUrls = entries.flatMap((entry) => entry.urls);
  const total = allUrls.length;
  let done = 0;
  onProgress?.({ done, total });

  const CONCURRENCY = 6;
  let cursor = 0;

  async function worker() {
    while (cursor < allUrls.length) {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      const url = allUrls[cursor++];
      const existing = await cache.match(url);
      if (!existing) {
        const res = await fetch(url, { signal });
        if (!res.ok) {
          throw new Error(`Download failed (${res.status}). Please try again.`);
        }
        await cache.put(url, res);
      }
      signal?.throwIfAborted();
      done += 1;
      onProgress?.({ done, total });
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, allUrls.length) }, () =>
      worker(),
    ),
  );

  const nextSet = new Set(readOfflineBooks());
  for (const book of books) nextSet.add(book);
  const next = bookNames.filter((name) => nextSet.has(name));
  writeOfflineBooks(next);
  return next;
}

export async function removeBookOffline(
  book: BookName,
  chapterCount: number,
): Promise<BookName[]> {
  if (isOfflineCacheSupported()) {
    const cache = await caches.open(PINNED_CACHE_NAME);
    const urls = buildBookOfflineUrls(book, chapterCount);
    await Promise.all(urls.map((url) => cache.delete(url)));
  }
  const next = readOfflineBooks().filter((name) => name !== book);
  writeOfflineBooks(next);
  return next;
}

export async function clearAllOfflineDownloads(): Promise<BookName[]> {
  if (isOfflineCacheSupported()) {
    await caches.delete(PINNED_CACHE_NAME);
  }
  writeOfflineBooks([]);
  return [];
}

"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import japaneseNames from "@/data/japanese-book-names.json";
import {
  loadBsbSearchBucket,
  loadMeijiNtSearch,
  loadNtReadingsSearch,
  loadSearchBucket,
  loadVerseCounts,
  type SearchBookTuple,
  type SearchBsbBookTuple,
  type SearchBucketKey,
  type SearchJaBookTuple,
} from "@/lib/assets";
import {
  type BookName,
  bookNames,
  cacheChapterText,
  findMatchingJaVerse,
  normalizeForHighlight,
  normalizeJapaneseSearch,
  type ParsedReference,
  parseVerseReference,
  type SearchJaVerse,
  splitSearchTerms,
  type Translation,
} from "@/lib/chapter";

export type SearchScope = "all" | "nt" | "ot";
export type SearchJaEdition = "taisho" | "meiji";

export type SearchHit = {
  book: BookName;
  chapter: number;
  verse: number;
  endVerse?: number;
  ja: string;
  en: string;
  readingMatch?: string;
  matchedIn: "ja" | "en" | "reading";
  openInMeiji: boolean;
};

const ALL_BUCKETS: SearchBucketKey[] = ["nt", "ot1", "ot2", "ot3", "ot4"];
const NT_BUCKETS: SearchBucketKey[] = ["nt"];
const OT_BUCKETS: SearchBucketKey[] = ["ot1", "ot2", "ot3", "ot4"];
export const RESULTS_PAGE_SIZE = 60;

const surfaceTexts = cacheChapterText<SearchJaVerse>(([, text]) =>
  normalizeForHighlight(text),
);
const readingTexts = cacheChapterText<SearchJaVerse>(([, text]) =>
  normalizeJapaneseSearch(text),
);
const englishTexts = cacheChapterText<string>((text) => text.toLowerCase());

export function hasJapanese(text: string): boolean {
  return /[\u3040-\u30ff\u3400-\u9fff\uF900-\uFAFF]/.test(text);
}

export function hasKana(text: string): boolean {
  return /[\u3040-\u30ff]/.test(text);
}

export function useScriptureSearch({
  enabled,
  initialTranslation = "KJV",
  initialJaEdition = "taisho",
  initialVerseCounts = null,
}: {
  enabled: boolean;
  initialTranslation?: Translation;
  initialJaEdition?: SearchJaEdition;
  initialVerseCounts?: Record<BookName, number[]> | null;
}) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<SearchScope>("all");
  const [bookFilter, setBookFilter] = useState<BookName | null>(null);
  const [searchTranslation, setSearchTranslation] =
    useState<Translation>(initialTranslation);
  const [searchJaEdition, setSearchJaEdition] =
    useState<SearchJaEdition>(initialJaEdition);

  const [buckets, setBuckets] = useState<
    Partial<Record<SearchBucketKey, SearchBookTuple[]>>
  >({});
  const [bsbBuckets, setBsbBuckets] = useState<
    Partial<Record<SearchBucketKey, SearchBsbBookTuple[]>>
  >({});
  const [meijiNtBooks, setMeijiNtBooks] = useState<SearchJaBookTuple[] | null>(
    null,
  );
  const [ntReadingBooks, setNtReadingBooks] = useState<
    SearchJaBookTuple[] | null
  >(null);

  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [resultLimit, setResultLimit] = useState(RESULTS_PAGE_SIZE);
  const [verseCounts, setVerseCounts] = useState<Record<
    BookName,
    number[]
  > | null>(initialVerseCounts);

  const loadedKeysRef = useRef(new Set<SearchBucketKey>());
  const loadedBsbKeysRef = useRef(new Set<SearchBucketKey>());
  const loadedMeijiRef = useRef(false);
  const loadedReadingsRef = useRef(false);

  useEffect(() => {
    if (!enabled || verseCounts) return;
    loadVerseCounts()
      .then(setVerseCounts)
      .catch(() => {});
  }, [enabled, verseCounts]);

  const requiredBuckets =
    scope === "nt" ? NT_BUCKETS : scope === "ot" ? OT_BUCKETS : ALL_BUCKETS;
  const trimmedQuery = query.trim();
  const deferredQuery = useDeferredValue(trimmedQuery);
  const isJaQuery = hasJapanese(deferredQuery);
  const needsMeijiNt = searchJaEdition === "meiji" && scope !== "ot";
  const needsBsb = searchTranslation === "BSB";
  const needsReadings =
    isJaQuery &&
    hasKana(deferredQuery) &&
    searchJaEdition === "taisho" &&
    scope !== "ot";

  const referenceJump = useMemo<ParsedReference | null>(() => {
    if (!trimmedQuery || !verseCounts) return null;
    return parseVerseReference(trimmedQuery, verseCounts, japaneseNames);
  }, [trimmedQuery, verseCounts]);

  // Load core search buckets progressively without cancelling in-flight requests
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setLoadError(false);

    for (const key of requiredBuckets) {
      if (loadedKeysRef.current.has(key)) continue;
      loadSearchBucket(key)
        .then((data) => {
          loadedKeysRef.current.add(key);
          if (active) {
            setBuckets((prev) => (prev[key] ? prev : { ...prev, [key]: data }));
          }
        })
        .catch(() => {
          if (active) setLoadError(true);
        });
    }
    return () => {
      active = false;
    };
  }, [enabled, requiredBuckets, retryCount]);

  // Lazy-load BSB search buckets only when BSB search is selected
  useEffect(() => {
    if (!enabled || !needsBsb) return;
    let active = true;
    setLoadError(false);

    for (const key of requiredBuckets) {
      if (loadedBsbKeysRef.current.has(key)) continue;
      loadBsbSearchBucket(key)
        .then((data) => {
          loadedBsbKeysRef.current.add(key);
          if (active) {
            setBsbBuckets((prev) =>
              prev[key] ? prev : { ...prev, [key]: data },
            );
          }
        })
        .catch(() => {
          if (active) setLoadError(true);
        });
    }
    return () => {
      active = false;
    };
  }, [enabled, needsBsb, requiredBuckets, retryCount]);

  // Lazy-load Meiji NT search index only when Meiji NT is selected
  useEffect(() => {
    if (!enabled || !needsMeijiNt || loadedMeijiRef.current) return;
    let active = true;
    setLoadError(false);

    loadMeijiNtSearch()
      .then((data) => {
        loadedMeijiRef.current = true;
        if (active) setMeijiNtBooks(data);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [enabled, needsMeijiNt, retryCount]);

  // Lazy-load NT furigana reading index only when the query contains kana
  useEffect(() => {
    if (!enabled || !needsReadings || loadedReadingsRef.current) return;
    let active = true;

    loadNtReadingsSearch()
      .then((data) => {
        loadedReadingsRef.current = true;
        if (active) setNtReadingBooks(data);
      })
      .catch(() => {
        // Non-fatal: plain text search still works even if readings fail
      });
    return () => {
      active = false;
    };
  }, [enabled, needsReadings, retryCount]);

  const coreLoaded = requiredBuckets.filter((k) => Boolean(buckets[k])).length;
  const bsbLoaded = needsBsb
    ? requiredBuckets.filter((k) => Boolean(bsbBuckets[k])).length
    : 0;
  const totalExpected =
    requiredBuckets.length +
    (needsBsb ? requiredBuckets.length : 0) +
    (needsMeijiNt ? 1 : 0);
  const totalLoaded =
    coreLoaded + bsbLoaded + (needsMeijiNt && meijiNtBooks ? 1 : 0);
  const loading = enabled && !loadError && totalLoaded < totalExpected;

  const meijiByBook = useMemo(() => {
    if (!meijiNtBooks) return null;
    return new Map(meijiNtBooks);
  }, [meijiNtBooks]);

  const readingsByBook = useMemo(() => {
    if (!ntReadingBooks) return null;
    return new Map(ntReadingBooks);
  }, [ntReadingBooks]);

  const bsbByBook = useMemo(() => {
    const map = new Map<number, string[][]>();
    for (const key of requiredBuckets) {
      const books = bsbBuckets[key];
      if (!books) continue;
      for (const [bookIndex, chapters] of books) {
        map.set(bookIndex, chapters);
      }
    }
    return map;
  }, [bsbBuckets, requiredBuckets]);

  const searchTerms = useMemo(
    () => splitSearchTerms(deferredQuery),
    [deferredQuery],
  );

  const { hits, truncated, totalMatches, bookBreakdown } = useMemo(() => {
    if (!deferredQuery || searchTerms.length === 0) {
      return {
        hits: [] as SearchHit[],
        truncated: false,
        totalMatches: 0,
        bookBreakdown: [] as { book: BookName; count: number }[],
      };
    }
    if (!isJaQuery && deferredQuery.length < 2) {
      return {
        hits: [] as SearchHit[],
        truncated: false,
        totalMatches: 0,
        bookBreakdown: [] as { book: BookName; count: number }[],
      };
    }

    const enNeedles = isJaQuery
      ? []
      : searchTerms.map((term) => term.toLowerCase());
    const jaNeedles = isJaQuery
      ? searchTerms.map((term) => normalizeForHighlight(term))
      : [];
    const kanaNeedles = needsReadings
      ? searchTerms.map((term) => normalizeJapaneseSearch(term))
      : [];
    const results: SearchHit[] = [];
    let more = false;
    let total = 0;
    const bookCounts = new Map<BookName, number>();

    for (const key of requiredBuckets) {
      const books = buckets[key];
      if (!books) continue;
      for (const [bookIndex, chapters] of books) {
        const book = bookNames[bookIndex];
        const isNt = key === "nt";
        const meijiChapters =
          isNt && searchJaEdition === "meiji"
            ? meijiByBook?.get(bookIndex)
            : undefined;
        const readingChapters =
          isNt && needsReadings ? readingsByBook?.get(bookIndex) : undefined;
        const bsbBookChapters = needsBsb ? bsbByBook.get(bookIndex) : undefined;
        const matchesBookFilter = !bookFilter || book === bookFilter;

        for (let chIdx = 0; chIdx < chapters.length; chIdx++) {
          const [defaultJaVerses, kjvTexts] = chapters[chIdx];
          const jaVerses = meijiChapters?.[chIdx] ?? defaultJaVerses;
          const enTexts = bsbBookChapters?.[chIdx] ?? kjvTexts;
          const readingVerses = readingChapters?.[chIdx];

          if (isJaQuery) {
            const surfaces = surfaceTexts(jaVerses);
            const readings = readingVerses && readingTexts(readingVerses);
            for (let vPos = 0; vPos < jaVerses.length; vPos++) {
              const [verseNum, jaText, endVerse] = jaVerses[vPos];
              const normalizedSurface = surfaces[vPos];
              const surfaceHit = jaNeedles.every((needle) =>
                normalizedSurface.includes(needle),
              );
              const reading = readings?.[vPos];
              const readingTextMatch =
                !surfaceHit &&
                reading !== undefined &&
                kanaNeedles.length > 0 &&
                kanaNeedles.every((needle) => reading.includes(needle))
                  ? readingVerses?.[vPos]?.[1]
                  : undefined;

              if (surfaceHit || readingTextMatch) {
                total++;
                bookCounts.set(book, (bookCounts.get(book) ?? 0) + 1);
                if (matchesBookFilter) {
                  if (results.length < resultLimit) {
                    results.push({
                      book,
                      chapter: chIdx + 1,
                      verse: verseNum,
                      endVerse,
                      ja: jaText,
                      en: enTexts[verseNum - 1] ?? "",
                      readingMatch: readingTextMatch,
                      matchedIn: surfaceHit ? "ja" : "reading",
                      openInMeiji: isNt && searchJaEdition === "meiji",
                    });
                  } else {
                    more = true;
                  }
                }
              }
            }
          } else {
            const lowercase = englishTexts(enTexts);
            for (let vIdx = 0; vIdx < enTexts.length; vIdx++) {
              const enText = enTexts[vIdx];
              if (!enText) continue;
              const lower = lowercase[vIdx];
              if (enNeedles.every((needle) => lower.includes(needle))) {
                total++;
                bookCounts.set(book, (bookCounts.get(book) ?? 0) + 1);
                if (matchesBookFilter) {
                  if (results.length < resultLimit) {
                    const verseNum = vIdx + 1;
                    const jaEntry = findMatchingJaVerse(jaVerses, verseNum);
                    results.push({
                      book,
                      chapter: chIdx + 1,
                      verse: verseNum,
                      ja: jaEntry?.[1] ?? "",
                      en: enText,
                      matchedIn: "en",
                      openInMeiji: isNt && searchJaEdition === "meiji",
                    });
                  } else {
                    more = true;
                  }
                }
              }
            }
          }
        }
      }
    }

    const breakdown: { book: BookName; count: number }[] = [];
    for (const name of bookNames) {
      const count = bookCounts.get(name);
      if (count) breakdown.push({ book: name, count });
    }

    return {
      hits: results,
      truncated: more,
      totalMatches: total,
      bookBreakdown: breakdown,
    };
  }, [
    bookFilter,
    bsbByBook,
    buckets,
    deferredQuery,
    isJaQuery,
    meijiByBook,
    needsBsb,
    needsReadings,
    readingsByBook,
    requiredBuckets,
    resultLimit,
    searchJaEdition,
    searchTerms,
  ]);

  useEffect(() => {
    setResultLimit(RESULTS_PAGE_SIZE);
    setBookFilter(null);
  }, [query, scope, searchTranslation, searchJaEdition]);

  const retry = () => setRetryCount((n) => n + 1);
  const showMore = () => setResultLimit((prev) => prev + RESULTS_PAGE_SIZE);

  return {
    query,
    setQuery,
    trimmedQuery,
    scope,
    setScope,
    bookFilter,
    setBookFilter,
    searchTranslation,
    setSearchTranslation,
    searchJaEdition,
    setSearchJaEdition,
    isJaQuery,
    searchTerms,
    referenceJump,
    hits,
    truncated,
    totalMatches,
    bookBreakdown,
    loading,
    loadError,
    totalLoaded,
    totalExpected,
    retry,
    showMore,
  };
}

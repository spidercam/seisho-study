"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import japaneseNames from "@/data/japanese-book-names.json";
import {
  loadBsbSearchBucket,
  loadMeijiNtSearch,
  loadNtReadingsSearch,
  loadSearchBucket,
  loadVerseCounts,
  loadWordIndex,
  type SearchBookTuple,
  type SearchBsbBookTuple,
  type SearchBucketKey,
  type SearchJaBookTuple,
  type WordIndex,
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

export type Concordance = {
  lemma: string;
  dictionaryReading: string;
  spelling: string;
  reading: string;
};
export type MatchMode = "word" | "spelling" | "reading";
type SearchScope = "all" | "nt" | "ot";
type SearchJaEdition = "taisho" | "meiji";

export type SearchHit = {
  book: BookName;
  chapter: number;
  verse: number;
  endVerse?: number;
  ja: string;
  en: string;
  readingMatch?: string;
  matchedWord?: string;
  matchedIn: "ja" | "en" | "reading";
  openInMeiji: boolean;
};

const ALL_BUCKETS: SearchBucketKey[] = ["nt", "ot1", "ot2", "ot3", "ot4"];
const NT_BUCKETS: SearchBucketKey[] = ["nt"];
const OT_BUCKETS: SearchBucketKey[] = ["ot1", "ot2", "ot3", "ot4"];
const RESULTS_PAGE_SIZE = 60;

const surfaceTexts = cacheChapterText<SearchJaVerse>(([, text]) =>
  normalizeForHighlight(text),
);
const readingTexts = cacheChapterText<SearchJaVerse>(([, text]) =>
  normalizeJapaneseSearch(text),
);
const englishTexts = cacheChapterText<string>((text) => text.toLowerCase());

function hasJapanese(text: string): boolean {
  return /[\u3040-\u30ff\u3400-\u9fff\uF900-\uFAFF]/.test(text);
}

function indexName(key: SearchBucketKey, meiji: boolean) {
  return key === "nt" && meiji ? "nt-meiji" : key;
}
function hasKana(text: string): boolean {
  return /[\u3040-\u30ff]/.test(text);
}

export function useScriptureSearch({
  enabled,
  concordance,
  mode,
  initialTranslation = "KJV",
  initialJaEdition = "taisho",
  initialVerseCounts = null,
}: {
  enabled: boolean;
  concordance?: Concordance;
  mode?: MatchMode;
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
  const [indexes, setIndexes] = useState<Record<string, WordIndex>>({});
  const needsWords = !!concordance;
  const needsReadings =
    !needsWords &&
    isJaQuery &&
    hasKana(deferredQuery) &&
    searchJaEdition === "taisho" &&
    scope !== "ot";

  const referenceJump = useMemo<ParsedReference | null>(() => {
    if (!trimmedQuery || !verseCounts) return null;
    return parseVerseReference(trimmedQuery, verseCounts, japaneseNames);
  }, [trimmedQuery, verseCounts]);

  // Asset loaders cache successful and pending requests. Subscribe again when
  // filters change so a late response can never leave a missing index skipped.
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setLoadError(false);
    const onError = () => {
      if (active) setLoadError(true);
    };

    for (const key of requiredBuckets) {
      if (needsWords) {
        const name = indexName(key, needsMeijiNt);
        loadWordIndex(name).then((index) => {
          if (active)
            setIndexes((prev) =>
              prev[name] ? prev : { ...prev, [name]: index },
            );
        }, onError);
      }
      loadSearchBucket(key).then((data) => {
        if (active)
          setBuckets((prev) => (prev[key] ? prev : { ...prev, [key]: data }));
      }, onError);
      if (needsBsb) {
        loadBsbSearchBucket(key).then((data) => {
          if (active)
            setBsbBuckets((prev) =>
              prev[key] ? prev : { ...prev, [key]: data },
            );
        }, onError);
      }
    }
    if (needsMeijiNt) {
      loadMeijiNtSearch().then((data) => {
        if (active) setMeijiNtBooks(data);
      }, onError);
    }
    return () => {
      active = false;
    };
  }, [
    enabled,
    requiredBuckets,
    needsWords,
    needsBsb,
    needsMeijiNt,
    retryCount,
  ]);

  // Lazy-load NT furigana reading index only when the query contains kana
  useEffect(() => {
    if (!enabled || !needsReadings) return;
    let active = true;

    loadNtReadingsSearch()
      .then((data) => {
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
    (needsWords ? requiredBuckets.length : 0) +
    requiredBuckets.length +
    (needsBsb ? requiredBuckets.length : 0) +
    (needsMeijiNt ? 1 : 0);
  const totalLoaded =
    (needsWords
      ? requiredBuckets.filter((k) => indexes[indexName(k, needsMeijiNt)])
          .length
      : 0) +
    coreLoaded +
    bsbLoaded +
    (needsMeijiNt && meijiNtBooks ? 1 : 0);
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
      if (!books || (needsBsb && !bsbBuckets[key])) continue;
      if (key === "nt" && needsMeijiNt && !meijiByBook) continue;
      const matches = new Map<number, string>();
      if (concordance) {
        const index = indexes[indexName(key, needsMeijiNt)];
        if (!index) continue;
        const reading = normalizeJapaneseSearch(concordance.reading);
        for (const [
          lemma,
          dictionaryReading,
          spelling,
          pronunciation,
          refs,
        ] of index) {
          const match =
            mode === "reading"
              ? normalizeJapaneseSearch(pronunciation) === reading
              : mode === "spelling"
                ? spelling === concordance.spelling
                : lemma === concordance.lemma &&
                  dictionaryReading === concordance.dictionaryReading;
          if (match) for (const ref of refs) matches.set(ref, spelling);
        }
      }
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
              const matchedWord = matches.get(
                (bookIndex * 1000 + chIdx + 1) * 1000 + verseNum,
              );
              const surfaceHit = concordance
                ? !!matchedWord
                : jaNeedles.every((needle) =>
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
                      matchedWord,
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
    concordance,
    mode,
    indexes,
    bookFilter,
    bsbBuckets,
    bsbByBook,
    buckets,
    deferredQuery,
    isJaQuery,
    meijiByBook,
    needsBsb,
    needsMeijiNt,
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
  }, [query, scope, searchTranslation, searchJaEdition, mode]);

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
    needsReadings,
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

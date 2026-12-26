"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import japaneseNames from "@/data/japanese-book-names.json";
import {
  type EnglishFile,
  type JapaneseFile,
  loadSearchFile,
  type ReadingFile,
  type SearchBucketKey,
  type SearchFiles,
  type WordFile,
} from "@/lib/assets";
import {
  type BookName,
  bookNames,
  cacheChapterText,
  findMatchingJaVerse,
  matchEnglishVerse,
  meijiBookNames,
  modernJapaneseBookNames,
  normalizeForHighlight,
  normalizeJapaneseSearch,
  type ParsedReference,
  parseEnglishSearchQuery,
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

// Keep positions for the current query. Resolve parallel text only for
// visible results, including English verses that share a Japanese verse.
type BookMatches = {
  book: BookName;
  key: SearchBucketKey;
  bookIndex: number;
  positions: {
    chapter: number;
    offset: number;
    matchedWord?: string;
    readingMatch?: string;
  }[];
};

const ALL_BUCKETS: SearchBucketKey[] = ["nt", "ot1", "ot2", "ot3", "ot4"];
const NT_BUCKETS: SearchBucketKey[] = ["nt"];
const OT_BUCKETS: SearchBucketKey[] = ["ot1", "ot2", "ot3", "ot4"];
const RESULTS_PAGE_SIZE = 60;
const japaneseBookInitials = new Set(
  [
    ...Object.values(japaneseNames),
    ...Object.values(modernJapaneseBookNames),
    ...Object.values(meijiBookNames),
  ].map((name) => normalizeJapaneseSearch(name[0])),
);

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

function japaneseFile(key: SearchBucketKey, meiji: boolean): JapaneseFile {
  return key === "nt" && meiji ? "nt-meiji" : `ja-${key}`;
}

function englishFile(key: SearchBucketKey, bsb: boolean): EnglishFile {
  return bsb ? `bsb-${key}` : `kjv-${key}`;
}

function readingFile(key: SearchBucketKey): ReadingFile {
  return `${key}-readings`;
}

function wordFile(key: SearchBucketKey, meiji: boolean): WordFile {
  return key === "nt" && meiji ? "words-nt-meiji" : `words-${key}`;
}

type FileName = keyof SearchFiles;

function useSearchFiles(
  names: FileName[],
  enabled: boolean,
  retryCount: number,
) {
  const [files, setFiles] = useState<Partial<SearchFiles>>({});
  const [failed, setFailed] = useState<FileName[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setFailed((previous) => (previous.length ? [] : previous));
    for (const name of names) {
      loadSearchFile(name).then(
        (data) => {
          if (active)
            setFiles((prev) => (prev[name] ? prev : { ...prev, [name]: data }));
        },
        () => {
          if (active) setFailed((prev) => [...prev, name]);
        },
      );
    }
    return () => {
      active = false;
    };
  }, [names, enabled, retryCount]);
  const loaded = names.filter((name) => files[name]).length;
  return { files, loaded, failed };
}

function isJapaneseChapter(
  verses: SearchJaVerse[] | string[],
): verses is SearchJaVerse[] {
  return Array.isArray(verses[0]);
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
  verseCounts,
}: {
  enabled: boolean;
  concordance?: Concordance;
  mode?: MatchMode;
  initialTranslation?: Translation;
  initialJaEdition?: SearchJaEdition;
  verseCounts: Record<BookName, number[]>;
}) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<SearchScope>("all");
  const [bookFilter, setBookFilter] = useState<BookName | null>(null);
  const [searchTranslation, setSearchTranslation] =
    useState<Translation>(initialTranslation);
  const [searchJaEdition, setSearchJaEdition] =
    useState<SearchJaEdition>(initialJaEdition);

  const [retryCount, setRetryCount] = useState(0);
  const [resultLimit, setResultLimit] = useState(RESULTS_PAGE_SIZE);
  const requiredBuckets =
    scope === "nt" ? NT_BUCKETS : scope === "ot" ? OT_BUCKETS : ALL_BUCKETS;
  const trimmedQuery = query.trim();
  const referenceJump = useMemo<ParsedReference | null>(() => {
    if (!trimmedQuery || concordance) return null;
    return parseVerseReference(trimmedQuery, verseCounts, japaneseNames);
  }, [trimmedQuery, verseCounts, concordance]);

  const searchable =
    !referenceJump && (trimmedQuery.length >= 2 || hasJapanese(trimmedQuery));
  const deferredQuery = useDeferredValue(searchable ? trimmedQuery : "");
  const isJaQuery = hasJapanese(deferredQuery);
  const needsMeijiNt = searchJaEdition === "meiji" && scope !== "ot";
  const needsBsb = searchTranslation === "BSB";
  const needsWords = !!concordance;
  const needsReadingsFor = (key: SearchBucketKey) =>
    !needsWords &&
    isJaQuery &&
    hasKana(deferredQuery) &&
    (key !== "nt" || searchJaEdition === "taisho");
  const needsReadings = requiredBuckets.some(needsReadingsFor);

  const primaryNames = useMemo(() => {
    const names: FileName[] = [];
    for (const key of requiredBuckets) {
      names.push(
        isJaQuery
          ? japaneseFile(key, needsMeijiNt)
          : englishFile(key, needsBsb),
      );
      if (needsWords) names.push(wordFile(key, needsMeijiNt));
      if (
        !needsWords &&
        isJaQuery &&
        hasKana(deferredQuery) &&
        (key !== "nt" || searchJaEdition === "taisho")
      ) {
        names.push(readingFile(key));
      }
    }
    return names;
  }, [
    requiredBuckets,
    isJaQuery,
    needsMeijiNt,
    needsBsb,
    needsWords,
    deferredQuery,
    searchJaEdition,
  ]);

  // Give someone typing a book name time to finish a reference before
  // starting a corpus download. Ordinary text and warm searches
  // don't need to wait. A trailing colon is an unfinished verse number.
  const [started, setStarted] = useState(false);
  const [settledQuery, setSettledQuery] = useState("");
  const waitForReference =
    enabled &&
    searchable &&
    !needsWords &&
    !started &&
    settledQuery !== trimmedQuery &&
    (trimmedQuery.length === 1
      ? japaneseBookInitials.has(normalizeJapaneseSearch(trimmedQuery))
      : Boolean(
          parseVerseReference(`${trimmedQuery} 1`, verseCounts, japaneseNames),
        ));
  useEffect(() => {
    if (!waitForReference) return;
    const timer = window.setTimeout(() => setSettledQuery(trimmedQuery), 250);
    return () => window.clearTimeout(timer);
  }, [waitForReference, trimmedQuery]);
  const fetchIndexes =
    enabled &&
    searchable &&
    !waitForReference &&
    deferredQuery === trimmedQuery;
  useEffect(() => {
    if (fetchIndexes) setStarted(true);
  }, [fetchIndexes]);
  const primary = useSearchFiles(primaryNames, fetchIndexes, retryCount);
  const { files, failed } = primary;

  const parsedEnglish = useMemo(
    () => (isJaQuery ? null : parseEnglishSearchQuery(deferredQuery)),
    [isJaQuery, deferredQuery],
  );

  const searchTerms = useMemo(
    () =>
      isJaQuery
        ? splitSearchTerms(deferredQuery)
        : (parsedEnglish?.highlightTerms ?? []),
    [isJaQuery, deferredQuery, parsedEnglish],
  );

  const { matchedBooks, totalMatches, bookBreakdown } = useMemo(() => {
    const matchedBooks: BookMatches[] = [];
    if (!searchable || !deferredQuery || searchTerms.length === 0) {
      return {
        matchedBooks,
        totalMatches: 0,
        bookBreakdown: [] as { book: BookName; count: number }[],
      };
    }

    const jaNeedles = isJaQuery
      ? searchTerms.map((term) => normalizeForHighlight(term))
      : [];
    const kanaNeedles = needsReadings
      ? searchTerms.map((term) => normalizeJapaneseSearch(term))
      : [];
    // For English queries, collect whole-word/phrase matches and substring fallbacks
    // separately; prefer whole-word matches when any exist across the searched corpus.
    const fallbackBooks: BookMatches[] = [];
    let hasExactEnglish = false;

    for (const key of requiredBuckets) {
      const name = isJaQuery
        ? japaneseFile(key, needsMeijiNt)
        : englishFile(key, needsBsb);
      const books = files[name];
      // Only publish a settled prefix in display order. A faster OT response
      // must not pull in translations for rows that NT hits will displace.
      if (!books) {
        if (failed.includes(name)) continue;
        break;
      }
      const keyReadings =
        !needsWords &&
        isJaQuery &&
        hasKana(deferredQuery) &&
        (key !== "nt" || searchJaEdition === "taisho")
          ? new Map(files[readingFile(key)])
          : undefined;
      const matches = new Map<number, string>();
      if (concordance) {
        const words = wordFile(key, needsMeijiNt);
        const index = files[words];
        if (!index) {
          if (failed.includes(words)) continue;
          break;
        }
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
        const readingChapters = keyReadings?.get(bookIndex);
        const positions: BookMatches["positions"] = [];
        const fallbackPositions: BookMatches["positions"] = [];

        for (let chIdx = 0; chIdx < chapters.length; chIdx++) {
          const verses = chapters[chIdx];
          if (!verses.length) continue;
          if (isJapaneseChapter(verses)) {
            const jaVerses = verses;
            const readingVerses = readingChapters?.[chIdx];
            const surfaces = concordance ? undefined : surfaceTexts(jaVerses);
            const readings = readingVerses && readingTexts(readingVerses);
            for (let vPos = 0; vPos < jaVerses.length; vPos++) {
              const verseNum = jaVerses[vPos][0];
              const matchedWord =
                concordance &&
                matches.get((bookIndex * 1000 + chIdx + 1) * 1000 + verseNum);
              const surfaceHit = surfaces
                ? jaNeedles.every((needle) => surfaces[vPos].includes(needle))
                : !!matchedWord;
              const reading = readings?.[vPos];
              const readingTextMatch =
                !surfaceHit &&
                reading !== undefined &&
                kanaNeedles.length > 0 &&
                kanaNeedles.every((needle) => reading.includes(needle))
                  ? readingVerses?.[vPos]?.[1]
                  : undefined;

              if (surfaceHit || readingTextMatch) {
                positions.push({
                  chapter: chIdx + 1,
                  offset: vPos,
                  matchedWord,
                  readingMatch: readingTextMatch,
                });
              }
            }
          } else if (parsedEnglish) {
            const enTexts = verses;
            const lowercase = englishTexts(enTexts);
            for (let vIdx = 0; vIdx < enTexts.length; vIdx++) {
              const enText = enTexts[vIdx];
              if (!enText) continue;
              const score = matchEnglishVerse(lowercase[vIdx], parsedEnglish);
              if (score === 2) {
                hasExactEnglish = true;
                positions.push({ chapter: chIdx + 1, offset: vIdx });
              } else if (score === 1) {
                fallbackPositions.push({ chapter: chIdx + 1, offset: vIdx });
              }
            }
          }
        }
        if (positions.length) {
          matchedBooks.push({ book, key, bookIndex, positions });
        }
        if (fallbackPositions.length) {
          fallbackBooks.push({
            book,
            key,
            bookIndex,
            positions: fallbackPositions,
          });
        }
      }
    }

    const finalBooks =
      !isJaQuery && !hasExactEnglish ? fallbackBooks : matchedBooks;
    let total = 0;
    const breakdown: { book: BookName; count: number }[] = [];
    for (const { book, positions } of finalBooks) {
      total += positions.length;
      breakdown.push({ book, count: positions.length });
    }

    return {
      matchedBooks: finalBooks,
      totalMatches: total,
      bookBreakdown: breakdown,
    };
  }, [
    concordance,
    mode,
    files,
    failed,
    deferredQuery,
    isJaQuery,
    needsBsb,
    needsMeijiNt,
    needsReadings,
    needsWords,
    parsedEnglish,
    requiredBuckets,
    searchJaEdition,
    searchTerms,
    searchable,
  ]);

  // Only the displayed page needs parallel text. Keep its loads separate
  // from the match scan so pagination never rescans the corpus.
  const page = useMemo(() => {
    const groups = [];
    const names = new Set<FileName>();
    let remaining = resultLimit;
    for (const group of matchedBooks) {
      if (bookFilter && group.book !== bookFilter) continue;
      if (!remaining) break;
      const count = Math.min(remaining, group.positions.length);
      groups.push({ group, count });
      remaining -= count;
      names.add(
        isJaQuery
          ? englishFile(group.key, needsBsb)
          : japaneseFile(group.key, needsMeijiNt),
      );
    }
    const total = bookFilter
      ? (bookBreakdown.find((entry) => entry.book === bookFilter)?.count ?? 0)
      : totalMatches;
    return { groups, names: [...names], truncated: total > resultLimit };
  }, [
    matchedBooks,
    bookFilter,
    bookBreakdown,
    totalMatches,
    resultLimit,
    isJaQuery,
    needsBsb,
    needsMeijiNt,
  ]);

  const parallel = useSearchFiles(page.names, fetchIndexes, retryCount);
  const hits = useMemo(() => {
    const results: SearchHit[] = [];
    const japanese = isJaQuery ? files : parallel.files;
    const english = isJaQuery ? parallel.files : files;
    for (const {
      group: { book, bookIndex, key, positions },
      count,
    } of page.groups) {
      const ja = japanese[japaneseFile(key, needsMeijiNt)]?.find(
        ([id]) => id === bookIndex,
      )?.[1];
      const en = english[englishFile(key, needsBsb)]?.find(
        ([id]) => id === bookIndex,
      )?.[1];
      if (!ja || !en) break;
      const openInMeiji = key === "nt" && needsMeijiNt;
      for (let i = 0; i < count; i++) {
        const { chapter, offset, matchedWord, readingMatch } = positions[i];
        const jaVerses = ja[chapter - 1];
        const enTexts = en[chapter - 1];
        if (isJaQuery) {
          const [verse, text, endVerse] = jaVerses[offset];
          results.push({
            book,
            chapter,
            verse,
            endVerse,
            ja: text,
            en: enTexts[verse - 1] ?? "",
            matchedWord,
            readingMatch,
            matchedIn: readingMatch ? "reading" : "ja",
            openInMeiji,
          });
        } else {
          const verse = offset + 1;
          results.push({
            book,
            chapter,
            verse,
            ja: findMatchingJaVerse(jaVerses, verse)?.[1] ?? "",
            en: enTexts[offset],
            matchedIn: "en",
            openInMeiji,
          });
        }
      }
    }
    return results;
  }, [page, files, parallel.files, isJaQuery, needsBsb, needsMeijiNt]);

  const totalExpected = primaryNames.length + page.names.length;
  const totalLoaded = primary.loaded + parallel.loaded;
  const loadError =
    fetchIndexes && (failed.length > 0 || parallel.failed.length > 0);
  const loading =
    enabled &&
    searchable &&
    !loadError &&
    (!fetchIndexes || totalLoaded < totalExpected);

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
    truncated: page.truncated,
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

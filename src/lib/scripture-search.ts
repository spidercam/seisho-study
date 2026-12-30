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
  normalizeForHighlight,
  normalizeJapaneseSearch,
  parseEnglishSearchQuery,
  type SearchJaVerse,
  splitSearchTerms,
  type Translation,
} from "@/lib/chapter";

import { loadWasmScanner, type WasmScanner } from "@/lib/seishoscan-wasm";

export type Concordance = {
  lemma: string;
  dictionaryReading: string;
  spelling: string;
  reading: string;
};
export type MatchMode = "word" | "spelling" | "reading";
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

function isJapaneseChapter(
  verses: SearchJaVerse[] | string[],
): verses is SearchJaVerse[] {
  return Array.isArray(verses[0]);
}

function hasKana(text: string): boolean {
  return /[\u3040-\u30ff]/.test(text);
}

export type SearchOptions = {
  query: string;
  scope: SearchScope;
  searchJaEdition: SearchJaEdition;
  searchTranslation: Translation;
  concordance?: Concordance;
  mode?: MatchMode;
};
export type SearchRequest = {
  id: number;
  options: SearchOptions;
  bookFilter: BookName | null;
  resultLimit: number;
  compressed: boolean;
};
export type SearchResponse = {
  id: number;
  hits: SearchHit[];
  totalMatches: number;
  bookBreakdown: { book: BookName; count: number }[];
  truncated: boolean;
  totalLoaded: number;
  totalExpected: number;
  loadError: boolean;
};

export function planSearch({
  query,
  scope,
  searchJaEdition,
  searchTranslation,
  concordance,
  mode,
}: SearchOptions) {
  const requiredBuckets =
    scope === "nt" ? NT_BUCKETS : scope === "ot" ? OT_BUCKETS : ALL_BUCKETS;
  const isJaQuery = hasJapanese(query);
  const needsMeijiNt = searchJaEdition === "meiji" && scope !== "ot";
  const needsBsb = searchTranslation === "BSB";
  const needsWords = !!concordance;
  const needsReadingsFor = (key: SearchBucketKey) =>
    !needsWords &&
    isJaQuery &&
    hasKana(query) &&
    (key !== "nt" || searchJaEdition === "taisho");
  const needsReadings = requiredBuckets.some(needsReadingsFor);

  const names: FileName[] = [];
  for (const key of requiredBuckets) {
    names.push(
      isJaQuery ? japaneseFile(key, needsMeijiNt) : englishFile(key, needsBsb),
    );
    if (needsWords) names.push(wordFile(key, needsMeijiNt));
    if (needsReadingsFor(key)) names.push(readingFile(key));
  }

  const parsedEnglish = isJaQuery ? null : parseEnglishSearchQuery(query);
  const searchTerms = isJaQuery
    ? splitSearchTerms(query)
    : (parsedEnglish?.highlightTerms ?? []);
  return {
    requiredBuckets,
    needsReadingsFor,
    concordance,
    mode,
    isJaQuery,
    needsMeijiNt,
    needsBsb,
    needsReadings,
    primaryNames: names,
    parsedEnglish,
    searchTerms,
  };
}
type Plan = ReturnType<typeof planSearch>;

export function scanSearch(
  plan: Plan,
  files: Partial<SearchFiles>,
  failed: FileName[],
  wasm?: WasmScanner | null,
) {
  const {
    requiredBuckets,
    needsReadingsFor,
    concordance,
    mode,
    isJaQuery,
    needsMeijiNt,
    needsBsb,
    needsReadings,
    parsedEnglish,
    searchTerms,
  } = plan;
  const matchedBooks: BookMatches[] = [];
  if (searchTerms.length === 0) {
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
    const readingFileData = needsReadingsFor(key)
      ? files[readingFile(key)]
      : undefined;
    const keyReadings = readingFileData ? new Map(readingFileData) : undefined;
    const wasmEnglish =
      !isJaQuery && parsedEnglish && wasm
        ? wasm.scanEnglish(
            books as [number, string[][]][],
            parsedEnglish.highlightTerms,
          )
        : null;
    const wasmSurface =
      isJaQuery && !concordance && wasm
        ? wasm.scanJapanese(
            books as [number, SearchJaVerse[][]][],
            jaNeedles,
            "surface",
          )
        : null;
    const wasmReadings =
      isJaQuery &&
      !concordance &&
      readingFileData &&
      kanaNeedles.length > 0 &&
      wasm
        ? wasm.scanJapanese(readingFileData, kanaNeedles, "reading")
        : null;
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
      let surfaceRow = wasmSurface?.bookStarts.get(bookIndex);
      let readingRow = wasmReadings?.bookStarts.get(bookIndex);
      let englishRow = wasmEnglish?.bookStarts.get(bookIndex);

      for (let chIdx = 0; chIdx < chapters.length; chIdx++) {
        const verses = chapters[chIdx];
        if (!verses.length) continue;
        if (isJapaneseChapter(verses)) {
          const jaVerses = verses;
          const readingVerses = readingChapters?.[chIdx];
          const useWasmSurface = wasmSurface && surfaceRow !== undefined;
          const useWasmReading =
            wasmReadings &&
            readingRow !== undefined &&
            readingVerses !== undefined;
          const surfaces =
            concordance || useWasmSurface ? undefined : surfaceTexts(jaVerses);
          const readings =
            useWasmReading || !readingVerses
              ? undefined
              : readingTexts(readingVerses);
          for (let vPos = 0; vPos < jaVerses.length; vPos++) {
            const verseNum = jaVerses[vPos][0];
            const matchedWord =
              concordance &&
              matches.get((bookIndex * 1000 + chIdx + 1) * 1000 + verseNum);
            const surfaceHit =
              wasmSurface && surfaceRow !== undefined
                ? wasmSurface.scores[surfaceRow] > 0
                : surfaces
                  ? jaNeedles.every((needle) => surfaces[vPos].includes(needle))
                  : !!matchedWord;
            if (surfaceRow !== undefined) surfaceRow++;

            let readingTextMatch: string | undefined;
            if (!surfaceHit && readingVerses && kanaNeedles.length > 0) {
              if (wasmReadings && readingRow !== undefined) {
                if (wasmReadings.scores[readingRow] > 0) {
                  readingTextMatch = readingVerses[vPos]?.[1];
                }
              } else {
                const reading = readings?.[vPos];
                if (
                  reading !== undefined &&
                  kanaNeedles.every((needle) => reading.includes(needle))
                ) {
                  readingTextMatch = readingVerses[vPos]?.[1];
                }
              }
            }
            if (readingRow !== undefined && readingVerses) readingRow++;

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
          const useWasmEnglish = wasmEnglish && englishRow !== undefined;
          const lowercase = useWasmEnglish ? undefined : englishTexts(enTexts);
          for (let vIdx = 0; vIdx < enTexts.length; vIdx++) {
            const enText = enTexts[vIdx];
            const rowIndex = englishRow;
            if (englishRow !== undefined) englishRow++;
            if (!enText) continue;
            const score =
              wasmEnglish && rowIndex !== undefined
                ? wasmEnglish.scores[rowIndex]
                : lowercase
                  ? matchEnglishVerse(lowercase[vIdx], parsedEnglish)
                  : 0;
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
}

type Matches = ReturnType<typeof scanSearch>;

function selectPage(
  { matchedBooks, totalMatches, bookBreakdown }: Matches,
  { bookFilter, resultLimit }: SearchRequest,
  { isJaQuery, needsBsb, needsMeijiNt }: Plan,
) {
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
}

function resolveHits(
  page: ReturnType<typeof selectPage>,
  files: Partial<SearchFiles>,
  { isJaQuery, needsBsb, needsMeijiNt }: Plan,
) {
  const results: SearchHit[] = [];

  for (const {
    group: { book, bookIndex, key, positions },
    count,
  } of page.groups) {
    const ja = files[japaneseFile(key, needsMeijiNt)]?.find(
      ([id]) => id === bookIndex,
    )?.[1];
    const en = files[englishFile(key, needsBsb)]?.find(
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
}

// One session per reader. Keep indexes and positions here, across page changes.
// Late downloads populate the cache but only the latest request can publish.
export function createSearchSession(
  publish: (response: SearchResponse) => void,
) {
  const files: Partial<SearchFiles> = {};
  let wasm: WasmScanner | null = null;
  void loadWasmScanner().then((scanner) => {
    wasm = scanner;
  });
  let current = 0;
  let cached: { key: string; matches: Matches } | undefined;
  return (request: SearchRequest) => {
    const { id, options, compressed } = request;
    current = id;
    const plan = planSearch(options);
    const { primaryNames } = plan;
    const key = JSON.stringify(options);
    const pending = new Set<FileName>();
    const failed: FileName[] = [];
    function load(name: FileName) {
      if (files[name] || pending.has(name) || failed.includes(name)) return;
      pending.add(name);
      loadSearchFile(name, compressed)
        .then(
          (data) => {
            Object.assign(files, { [name]: data });
          },
          () => {
            failed.push(name);
          },
        )
        .then(() => {
          pending.delete(name);
          if (current === id) update(primaryNames.includes(name));
        });
    }
    let matches = cached?.key === key ? cached.matches : undefined;
    function update(rescan: boolean) {
      if (rescan || !matches) matches = scanSearch(plan, files, failed, wasm);
      // Only reuse a scan once every primary bucket succeeded.
      if (primaryNames.every((name) => files[name])) cached = { key, matches };
      const page = selectPage(matches, request, plan);
      for (const name of page.names) load(name);
      const names = [...primaryNames, ...page.names];
      publish({
        id,
        hits: resolveHits(page, files, plan),
        totalMatches: matches.totalMatches,
        bookBreakdown: matches.bookBreakdown,
        truncated: page.truncated,
        totalExpected: names.length,
        totalLoaded: names.filter((name) => files[name]).length,
        loadError: names.some((name) => failed.includes(name)),
      });
    }
    for (const name of primaryNames) load(name);
    update(false);
  };
}

"use client";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import japaneseNames from "@/data/japanese-book-names.json";
import {
  type BookName,
  meijiBookNames,
  modernJapaneseBookNames,
  normalizeJapaneseSearch,
  type ParsedReference,
  parseVerseReference,
  type Translation,
} from "@/lib/chapter";
import {
  type Concordance,
  createSearchSession,
  hasJapanese,
  type MatchMode,
  planSearch,
  type SearchJaEdition,
  type SearchRequest,
  type SearchResponse,
  type SearchScope,
} from "@/lib/scripture-search";

export type { Concordance, MatchMode, SearchHit } from "@/lib/scripture-search";

function createClient(publish: (response: SearchResponse) => void) {
  let worker: Worker | undefined;
  let fallback: ReturnType<typeof createSearchSession> | undefined;
  let latest: SearchRequest;
  function useFallback() {
    worker?.terminate();
    worker = undefined;
    fallback ??= createSearchSession(publish);
    fallback(latest);
  }
  try {
    worker = new Worker(
      new URL("../lib/scripture-search.worker.ts", import.meta.url),
      { name: "scripture-search" },
    );
    worker.onmessage = ({ data }: MessageEvent<SearchResponse>) =>
      publish(data);
    worker.onerror = useFallback;
    worker.onmessageerror = useFallback;
  } catch {
    // Browsers and policies that block workers can still search cached data.
  }
  return {
    send(request: SearchRequest) {
      latest = request;
      if (worker) worker.postMessage(request);
      else useFallback();
    },
    dispose() {
      worker?.terminate();
    },
  };
}

const RESULTS_PAGE_SIZE = 60;
const japaneseBookInitials = new Set(
  [
    ...Object.values(japaneseNames),
    ...Object.values(modernJapaneseBookNames),
    ...Object.values(meijiBookNames),
  ].map((name) => normalizeJapaneseSearch(name[0])),
);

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
  const trimmedQuery = query.trim();
  const referenceJump = useMemo<ParsedReference | null>(() => {
    if (!trimmedQuery || concordance) return null;
    return parseVerseReference(trimmedQuery, verseCounts, japaneseNames);
  }, [trimmedQuery, verseCounts, concordance]);

  const searchable =
    !referenceJump && (trimmedQuery.length >= 2 || hasJapanese(trimmedQuery));
  const deferredQuery = useDeferredValue(searchable ? trimmedQuery : "");

  const options = useMemo(
    () => ({
      query: deferredQuery,
      scope,
      searchJaEdition,
      searchTranslation,
      concordance,
      mode,
    }),
    [
      deferredQuery,
      scope,
      searchJaEdition,
      searchTranslation,
      concordance,
      mode,
    ],
  );
  const { isJaQuery, needsReadings, searchTerms, primaryNames } = useMemo(
    () => planSearch(options),
    [options],
  );
  // Give someone typing a book name time to finish a reference before
  // starting a corpus download. Ordinary text and warm searches
  // don't need to wait. A trailing colon is an unfinished verse number.
  const [started, setStarted] = useState(false);
  const [settledQuery, setSettledQuery] = useState("");
  const waitForReference =
    enabled &&
    searchable &&
    !concordance &&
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

  const client = useRef<ReturnType<typeof createClient> | null>(null);
  const serial = useRef(0);
  const [reply, setReply] = useState<{
    options: typeof options;
    bookFilter: BookName | null;
    resultLimit: number;
    retryCount: number;
    data: SearchResponse;
  }>();
  const active = useRef<(data: SearchResponse) => void>(() => {});
  useEffect(
    () => () => {
      client.current?.dispose();
      client.current = null;
    },
    [],
  );
  useEffect(() => {
    if (!fetchIndexes) return;
    const id = ++serial.current;
    active.current = (data) => {
      if (data.id === id)
        setReply({ options, bookFilter, resultLimit, retryCount, data });
    };
    client.current ??= createClient((data) => active.current(data));
    client.current.send({
      id,
      options,
      bookFilter,
      resultLimit,
      compressed: typeof DecompressionStream !== "undefined",
    });
    return () => {
      active.current = () => {};
    };
  }, [fetchIndexes, options, bookFilter, resultLimit, retryCount]);
  const sameSearch =
    fetchIndexes &&
    reply?.options === options &&
    reply.retryCount === retryCount;
  const data = sameSearch ? reply.data : undefined;
  const samePage = sameSearch && reply.bookFilter === bookFilter;
  const hits = samePage ? reply.data.hits : [];
  const {
    totalMatches = 0,
    bookBreakdown = [],
    totalLoaded = 0,
    totalExpected = primaryNames.length,
    loadError = false,
    truncated = false,
  } = data ?? {};
  const loading =
    enabled &&
    searchable &&
    !loadError &&
    (!samePage ||
      reply.resultLimit !== resultLimit ||
      totalLoaded < totalExpected);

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

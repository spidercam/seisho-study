"use client";

import {
  ArrowClockwise,
  ArrowRight,
  MagnifyingGlass,
  X,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { HighlightedText } from "@/components/highlighted-text";
import { SearchResultsSkeleton } from "@/components/search-results-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import japaneseNames from "@/data/japanese-book-names.json";
import {
  type SearchHit,
  useScriptureSearch,
} from "@/hooks/use-scripture-search";
import {
  type BookName,
  chapterHref,
  type ParsedReference,
  testamentFor,
  testaments,
  verseHash,
} from "@/lib/chapter";
import { cn } from "@/lib/utils";

export function HomeSearchBar({
  verseCounts,
}: {
  verseCounts: Record<BookName, number[]>;
}) {
  const router = useRouter();
  const [panelOpen, setPanelOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const {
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
  } = useScriptureSearch({
    enabled: panelOpen,
    verseCounts,
  });

  // Hydrate initial search query from /?q=... (supports SearchAction & direct links)
  useEffect(() => {
    const initialQ = new URLSearchParams(window.location.search).get("q");
    if (initialQ?.trim()) {
      setQuery(initialQ);
      setPanelOpen(true);
    }
  }, [setQuery]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, scope, searchTranslation, searchJaEdition, bookFilter]);

  // Global '/' and Cmd/Ctrl+K shortcuts focus the homepage search bar
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setPanelOpen(true);
        inputRef.current?.focus();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable ||
          target.closest('[role="dialog"][data-open]'))
      ) {
        return;
      }
      if (event.key === "/") {
        event.preventDefault();
        setPanelOpen(true);
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close results popover when clicking outside the search container
  useEffect(() => {
    if (!panelOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setPanelOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [panelOpen]);

  const navigateToReference = useCallback(
    (ref: ParsedReference) => {
      setPanelOpen(false);
      const openInMeiji =
        searchJaEdition === "meiji" && testamentFor(ref.book) === testaments[1];
      router.push(
        chapterHref(ref.book, ref.chapter, openInMeiji ? "meiji" : undefined) +
          verseHash(ref.verse ?? 1),
      );
    },
    [router, searchJaEdition],
  );

  const navigateToHit = useCallback(
    (hit: SearchHit) => {
      setPanelOpen(false);
      router.push(
        chapterHref(
          hit.book,
          hit.chapter,
          hit.openInMeiji ? "meiji" : undefined,
        ) + verseHash(hit.verse),
      );
    },
    [router],
  );

  const totalNavigable = referenceJump ? 1 : hits.length;

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      setPanelOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (totalNavigable === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setPanelOpen(true);
      const next = (activeIndex + 1) % totalNavigable;
      setActiveIndex(next);
      listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setPanelOpen(true);
      const next = (activeIndex - 1 + totalNavigable) % totalNavigable;
      setActiveIndex(next);
      listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (referenceJump) {
        navigateToReference(referenceJump);
        return;
      }
      const selected = hits[activeIndex];
      if (selected) navigateToHit(selected);
    }
  };

  const showResults = panelOpen && trimmedQuery.length > 0;
  const waitingForHits =
    loading &&
    !referenceJump &&
    hits.length === 0 &&
    (isJaQuery || trimmedQuery.length >= 2);
  const breakdownClass =
    "flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border/60 bg-muted/20 px-3.5 py-2 text-[0.7rem]";

  return (
    <div ref={containerRef} className="relative mx-auto w-full max-w-2xl">
      <div
        className={cn(
          "flex items-center gap-2.5 rounded-2xl border bg-card px-4 py-1.5 shadow-sm transition-all",
          panelOpen
            ? "border-primary/70 ring-4 ring-primary/12"
            : "border-border/90 hover:border-primary/50",
        )}
      >
        <MagnifyingGlass
          aria-hidden
          className="size-4.5 shrink-0 text-muted-foreground"
        />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onFocus={() => {
            setPanelOpen(true);
          }}
          onChange={(event) => {
            setPanelOpen(true);
            setQuery(event.target.value);
          }}
          onKeyDown={handleInputKeyDown}
          placeholder="Search text or verse"
          aria-label="Search Japanese or English scripture"
          aria-controls={showResults ? "home-search-results" : undefined}
          className="h-11 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-[0.95rem] [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              if (new URLSearchParams(window.location.search).has("q")) {
                window.history.replaceState(
                  null,
                  "",
                  window.location.pathname + window.location.hash,
                );
              }
              inputRef.current?.focus();
            }}
            className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : (
          <kbd
            aria-hidden
            className="hidden shrink-0 rounded-md border border-border/80 bg-muted/70 px-1.5 py-0.5 font-mono text-[0.7rem] text-muted-foreground sm:inline-block"
          >
            /
          </kbd>
        )}
      </div>

      {/* Live dropdown results panel */}
      {showResults && (
        <div
          id="home-search-results"
          className="absolute right-0 left-0 z-40 mt-2 flex max-h-[min(68dvh,34rem)] flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl"
        >
          {/* Filter bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/35 px-3.5 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <div
                className="inline-flex gap-0.5 rounded-lg bg-muted p-0.5"
                role="group"
                aria-label="Search scope"
              >
                {(
                  [
                    ["all", "All"],
                    ["nt", "NT"],
                    ["ot", "OT"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={scope === id}
                    onClick={() => setScope(id)}
                    className={cn(
                      "rounded-md px-2 py-1 font-medium transition-colors",
                      scope === id
                        ? "bg-popover text-primary shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {scope !== "ot" && (
                <div
                  className="inline-flex gap-0.5 rounded-lg bg-muted p-0.5"
                  role="group"
                  aria-label="New Testament Japanese edition"
                >
                  {(
                    [
                      ["taisho", "Taishō"],
                      ["meiji", "Meiji"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={searchJaEdition === id}
                      onClick={() => setSearchJaEdition(id)}
                      className={cn(
                        "rounded-md px-2 py-1 font-medium transition-colors",
                        searchJaEdition === id
                          ? "bg-popover text-primary shadow-xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              <div
                className="inline-flex gap-0.5 rounded-lg bg-muted p-0.5"
                role="group"
                aria-label="English translation"
              >
                {(["KJV", "BSB"] as const).map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={searchTranslation === id}
                    onClick={() => setSearchTranslation(id)}
                    className={cn(
                      "rounded-md px-2 py-1 font-medium transition-colors",
                      searchTranslation === id
                        ? "bg-popover text-primary shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {id}
                  </button>
                ))}
              </div>
            </div>

            <div
              aria-live="polite"
              aria-atomic="true"
              aria-busy={loading}
              className="flex items-center gap-2 text-muted-foreground tabular-nums"
            >
              {referenceJump ? (
                <span>1 passage</span>
              ) : loadError ? (
                <>
                  <span>Search incomplete</span>
                  <button
                    type="button"
                    onClick={retry}
                    className="inline-flex items-center gap-1 rounded border border-border bg-popover px-2 py-0.5 font-medium text-foreground hover:bg-muted"
                  >
                    <ArrowClockwise aria-hidden className="size-3" />
                    Retry
                  </button>
                </>
              ) : loading ? (
                <span>
                  Searching ({totalLoaded}/{totalExpected})…
                </span>
              ) : (
                <span>
                  {totalMatches.toLocaleString()}{" "}
                  {totalMatches === 1 ? "match" : "matches"}
                </span>
              )}
            </div>
          </div>

          {waitingForHits && !bookBreakdown.length ? (
            <div className={breakdownClass} aria-hidden="true">
              {[1, 2, 3, 4, 5, 6].map((item) => (
                <Skeleton
                  key={item}
                  className="h-[calc(1lh+0.375rem)] w-24 shrink-0 rounded-full"
                />
              ))}
            </div>
          ) : (
            bookBreakdown.length > 1 && (
              <div
                role="group"
                aria-label="Filter results by book"
                className={breakdownClass}
              >
                <button
                  type="button"
                  aria-pressed={bookFilter === null}
                  onClick={() => setBookFilter(null)}
                  className={cn(
                    "shrink-0 rounded-full border px-2.5 py-0.5 font-medium transition-colors",
                    bookFilter === null
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  All ({totalMatches})
                </button>
                {bookBreakdown.map(({ book, count }) => (
                  <button
                    key={book}
                    type="button"
                    aria-pressed={bookFilter === book}
                    onClick={() =>
                      setBookFilter((prev) => (prev === book ? null : book))
                    }
                    className={cn(
                      "shrink-0 rounded-full border px-2.5 py-0.5 font-medium transition-colors",
                      bookFilter === book
                        ? "border-primary/40 bg-primary/10 text-primary"
                        : "border-border bg-card text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {book} ({count})
                  </button>
                ))}
              </div>
            )
          )}

          {/* Results list */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 sm:p-2.5">
            {!referenceJump && !isJaQuery && trimmedQuery.length < 2 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                Type at least 2 characters for English search, or enter a
                reference like <span className="font-medium">John 3:16</span>.
              </p>
            ) : !referenceJump && hits.length === 0 && loading ? (
              <SearchResultsSkeleton
                home
                japanese={isJaQuery}
                readings={needsReadings}
              />
            ) : !referenceJump && hits.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                {loadError
                  ? "Search incomplete. Retry to load missing verses."
                  : "No matching verses."}
              </p>
            ) : (
              <>
                <ul
                  ref={listRef}
                  aria-label="Search results"
                  className="space-y-1 text-left"
                >
                  {referenceJump && (
                    <li id="home-search-hit-ref">
                      <Link
                        href={
                          chapterHref(
                            referenceJump.book,
                            referenceJump.chapter,
                            searchJaEdition,
                          ) + verseHash(referenceJump.verse ?? 1)
                        }
                        prefetch={false}
                        aria-current={activeIndex === 0 ? "true" : undefined}
                        onMouseEnter={() => setActiveIndex(0)}
                        onNavigate={() => setPanelOpen(false)}
                        className={cn(
                          "flex items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5 transition-colors focus-visible:outline-none",
                          activeIndex === 0
                            ? "bg-primary/10 ring-1 ring-primary/40"
                            : "hover:bg-primary/10",
                        )}
                      >
                        <div className="min-w-0">
                          <span className="text-[0.65rem] font-semibold tracking-wider text-primary uppercase">
                            Jump to passage
                          </span>
                          <p className="mt-0.5 text-sm font-semibold text-foreground">
                            {referenceJump.book} {referenceJump.chapter}
                            {referenceJump.verse !== undefined
                              ? `:${referenceJump.verse}`
                              : ""}
                            <span
                              lang="ja"
                              className="ml-2 font-serif text-xs font-normal text-muted-foreground"
                            >
                              {japaneseNames[referenceJump.book]}
                            </span>
                          </p>
                        </div>
                        <ArrowRight
                          aria-hidden
                          className="size-4 shrink-0 text-primary"
                        />
                      </Link>
                    </li>
                  )}

                  {hits.map((hit, idx) => {
                    const verseLabel = hit.endVerse
                      ? `${hit.verse}–${hit.endVerse}`
                      : String(hit.verse);
                    const selected = idx === activeIndex;

                    return (
                      <li
                        key={`${hit.book}-${hit.chapter}-${hit.verse}`}
                        id={`home-search-hit-${idx}`}
                      >
                        <Link
                          href={
                            chapterHref(
                              hit.book,
                              hit.chapter,
                              hit.openInMeiji ? "meiji" : undefined,
                            ) + verseHash(hit.verse)
                          }
                          prefetch={false}
                          aria-current={selected ? "true" : undefined}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onNavigate={() => setPanelOpen(false)}
                          className={cn(
                            "block rounded-xl px-3.5 py-2.5 transition-colors focus-visible:outline-none",
                            selected
                              ? "bg-muted/90 ring-1 ring-primary/30"
                              : "hover:bg-muted/75 focus-visible:bg-muted/80",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-primary">
                              {hit.book} {hit.chapter}:{verseLabel}
                            </span>
                            {hit.matchedIn === "reading" && (
                              <span className="rounded bg-secondary px-1.5 py-0.5 text-[0.65rem] font-medium text-secondary-foreground">
                                Reading match
                              </span>
                            )}
                          </div>
                          <p
                            lang="ja"
                            className="mt-1 line-clamp-2 font-serif text-sm leading-relaxed text-foreground"
                          >
                            <HighlightedText
                              text={hit.ja}
                              terms={hit.matchedIn === "ja" ? searchTerms : []}
                            />
                          </p>
                          {hit.readingMatch && (
                            <p
                              lang="ja"
                              className="mt-0.5 line-clamp-1 font-serif text-xs text-muted-foreground"
                            >
                              <HighlightedText
                                text={hit.readingMatch}
                                terms={searchTerms}
                              />
                            </p>
                          )}
                          <p
                            lang="en"
                            className={cn(
                              "mt-0.5 line-clamp-2 font-en-serif text-xs leading-relaxed text-muted-foreground",
                              // Match the first mobile skeleton even when a narrower
                              // system font fits the English excerpt on one line.
                              idx === 0 && !isJaQuery && "max-sm:min-h-[2lh]",
                            )}
                          >
                            <HighlightedText
                              text={hit.en}
                              terms={hit.matchedIn === "en" ? searchTerms : []}
                            />
                          </p>
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                {truncated && (
                  <div className="mt-2 flex justify-center pb-1">
                    <button
                      type="button"
                      onClick={showMore}
                      className="rounded-lg border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-muted"
                    >
                      Show more matches
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

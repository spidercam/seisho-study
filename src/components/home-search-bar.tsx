"use client";

import { MagnifyingGlass, X } from "@phosphor-icons/react/ssr";
import { useRouter } from "next/navigation";
import type * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SearchResultsSkeleton } from "@/components/search-results-skeleton";
import {
  SearchBookBreakdown,
  SearchFilterBar,
  SearchHitList,
} from "@/components/search-shared";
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

  // Close results popover when clicking or moving focus outside the search container
  useEffect(() => {
    if (!panelOpen) return;
    const closeIfOutside = (event: MouseEvent | FocusEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setPanelOpen(false);
      }
    };
    document.addEventListener("mousedown", closeIfOutside);
    document.addEventListener("focusin", closeIfOutside);
    return () => {
      document.removeEventListener("mousedown", closeIfOutside);
      document.removeEventListener("focusin", closeIfOutside);
    };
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
        <MagnifyingGlass aria-hidden className="size-5 shrink-0 text-primary" />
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
          placeholder="Search words or verses"
          aria-label="Search Japanese or English scripture"
          aria-controls={showResults ? "home-search-results" : undefined}
          className="h-11 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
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
          <SearchFilterBar
            scope={scope}
            onScopeChange={setScope}
            searchJaEdition={searchJaEdition}
            onSearchJaEditionChange={setSearchJaEdition}
            searchTranslation={searchTranslation}
            onSearchTranslationChange={setSearchTranslation}
            loading={loading}
            loadError={loadError}
            onRetry={retry}
            hasReferenceJump={Boolean(referenceJump)}
            status={
              loading ? (
                <span>
                  Searching ({totalLoaded}/{totalExpected})…
                </span>
              ) : (
                <span>
                  {totalMatches.toLocaleString()}{" "}
                  {totalMatches === 1 ? "match" : "matches"}
                </span>
              )
            }
          />

          <SearchBookBreakdown
            waitingForHits={waitingForHits}
            bookBreakdown={bookBreakdown}
            bookFilter={bookFilter}
            totalMatches={totalMatches}
            onSelectBook={setBookFilter}
            ariaLabel="Filter results by book"
          />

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
              <SearchHitList
                listRef={listRef}
                listClassName="text-left"
                idPrefix="home-search-hit"
                itemPaddingClassName="px-3.5"
                firstEnglishMinHeightClassName="max-sm:min-h-[2lh]"
                referenceJump={referenceJump}
                searchJaEdition={searchJaEdition}
                hits={hits}
                activeIndex={activeIndex}
                onHoverIndex={setActiveIndex}
                searchTerms={searchTerms}
                isJaQuery={isJaQuery}
                truncated={truncated}
                onShowMore={showMore}
                onNavigateReference={() => setPanelOpen(false)}
                onNavigateHit={() => setPanelOpen(false)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

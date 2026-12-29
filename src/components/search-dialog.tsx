"use client";

import { Dialog } from "@base-ui/react/dialog";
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
import verseCounts from "@/data/verse-counts.json";
import type { Concordance, MatchMode } from "@/hooks/use-scripture-search";
import {
  type SearchHit,
  useScriptureSearch,
} from "@/hooks/use-scripture-search";
import {
  type BookName,
  chapterHref,
  type ParsedReference,
  type Translation,
  testamentFor,
  testaments,
  verseHash,
} from "@/lib/chapter";
export function SearchDialog({
  open,
  onClose,
  triggerRef,
  currentBook,
  currentChapter,
  preferMeiji,
  activeTranslation,
  initialQuery,
  word,
  onSelectVerse,
}: {
  open: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLElement | null>;
  currentBook: BookName;
  currentChapter: number;
  preferMeiji: boolean;
  activeTranslation: Translation;
  initialQuery?: string;
  word?: Concordance;
  onSelectVerse: (verse: number) => void;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<MatchMode>("word");
  const [edited, setEdited] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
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
    enabled: open,
    verseCounts,
    concordance: edited ? undefined : word,
    mode,
    initialTranslation: activeTranslation,
    initialJaEdition: preferMeiji ? "meiji" : "taisho",
  });

  // Sync default search filters to the reader's active translation/edition on open
  useEffect(() => {
    if (open) {
      setEdited(false);
      setMode("word");
      setSearchTranslation(activeTranslation);
      setSearchJaEdition(preferMeiji ? "meiji" : "taisho");
      if (initialQuery !== undefined) {
        setQuery(initialQuery);
        setScope("all");
      }
    }
  }, [
    open,
    activeTranslation,
    preferMeiji,
    initialQuery,
    setQuery,
    setScope,
    setSearchTranslation,
    setSearchJaEdition,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, scope, searchTranslation, searchJaEdition, bookFilter, mode]);

  const navigateToReference = useCallback(
    (ref: ParsedReference) => {
      onClose();
      const targetVerse = ref.verse ?? 1;
      const openInMeiji =
        searchJaEdition === "meiji" && testamentFor(ref.book) === testaments[1];
      if (
        ref.book === currentBook &&
        ref.chapter === currentChapter &&
        openInMeiji === preferMeiji
      ) {
        onSelectVerse(targetVerse);
        return;
      }
      router.push(
        chapterHref(ref.book, ref.chapter, openInMeiji ? "meiji" : undefined) +
          verseHash(targetVerse),
      );
    },
    [
      currentBook,
      currentChapter,
      onClose,
      onSelectVerse,
      preferMeiji,
      router,
      searchJaEdition,
    ],
  );

  const navigateToHit = useCallback(
    (hit: SearchHit) => {
      onClose();
      if (
        hit.book === currentBook &&
        hit.chapter === currentChapter &&
        hit.openInMeiji === preferMeiji
      ) {
        onSelectVerse(hit.verse);
        return;
      }
      router.push(
        chapterHref(
          hit.book,
          hit.chapter,
          hit.openInMeiji ? "meiji" : undefined,
        ) + verseHash(hit.verse),
      );
    },
    [currentBook, currentChapter, onClose, onSelectVerse, preferMeiji, router],
  );

  const totalNavigable = referenceJump ? 1 : hits.length;

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || totalNavigable === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = (activeIndex + 1) % totalNavigable;
      setActiveIndex(next);
      listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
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

  const waitingForHits =
    loading &&
    !referenceJump &&
    hits.length === 0 &&
    (isJaQuery || trimmedQuery.length >= 2);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-[2px] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          initialFocus={inputRef}
          finalFocus={triggerRef}
          aria-label="Search scripture"
          className="fixed top-[min(10vh,4.5rem)] left-1/2 z-50 flex max-h-[min(80dvh,40rem)] w-[min(44rem,calc(100vw-1.5rem))] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl outline-none transition-all duration-150 data-ending-style:scale-98 data-ending-style:opacity-0 data-starting-style:scale-98 data-starting-style:opacity-0"
        >
          <Dialog.Title className="sr-only">Search scripture</Dialog.Title>

          <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5 sm:px-4">
            <MagnifyingGlass
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground"
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(event) => {
                setEdited(true);
                setQuery(event.target.value);
              }}
              onKeyDown={handleInputKeyDown}
              placeholder={`Jump to verse (John 3:16, 創世記 1:1) or search Japanese / ${searchTranslation}…`}
              aria-label="Search Japanese or English scripture"
              aria-controls="search-results-list"
              className="h-9 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
            />
            <Dialog.Close
              aria-label="Close search"
              className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X aria-hidden className="size-4" />
            </Dialog.Close>
          </div>

          {word && !edited && (
            <div
              role="group"
              aria-label="Concordance match"
              className="flex flex-wrap gap-1 px-3 py-2 text-xs"
            >
              {(["word", "spelling", "reading"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={mode === m}
                  className="study-chip"
                  onClick={() => {
                    setMode(m);
                    setQuery(m === "word" ? word.lemma : word[m]);
                    setActiveIndex(0);
                  }}
                >
                  Same {m}
                </button>
              ))}
              <span
                className="self-center px-1 text-muted-foreground"
                lang="ja"
              >
                {word.spelling} · {word.reading}
              </span>
            </div>
          )}
          <SearchFilterBar
            className="sm:px-4"
            controlsClassName="gap-2"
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
                  Loading ({totalLoaded}/{totalExpected})…
                </span>
              ) : trimmedQuery ? (
                <span>
                  {totalMatches.toLocaleString()}{" "}
                  {totalMatches === 1 ? "verse" : "verses"}
                  {bookBreakdown.length > 1
                    ? ` · ${bookBreakdown.length} books`
                    : ""}
                </span>
              ) : (
                <span>31,102 verses</span>
              )
            }
          />

          <SearchBookBreakdown
            className="sm:px-4"
            waitingForHits={waitingForHits}
            bookBreakdown={bookBreakdown}
            bookFilter={bookFilter}
            totalMatches={totalMatches}
            onSelectBook={setBookFilter}
            ariaLabel="Concordance breakdown by book"
          />

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 sm:p-3">
            {!trimmedQuery ? (
              <p className="px-2 py-8 text-center text-sm text-muted-foreground">
                Jump directly to a passage (e.g.{" "}
                <span className="font-medium text-foreground/85">
                  John 3:16
                </span>
                ,{" "}
                <span lang="ja" className="font-serif text-foreground/85">
                  創世記 1:1
                </span>
                ) or search kanji, kana readings (
                <span lang="ja" className="font-serif text-foreground/85">
                  はじめ
                </span>
                ), or {searchTranslation} English (multi-word supported). Use{" "}
                <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.7rem]">
                  ↑
                </kbd>{" "}
                /{" "}
                <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.7rem]">
                  ↓
                </kbd>{" "}
                and{" "}
                <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.7rem]">
                  Enter
                </kbd>{" "}
                to jump.
              </p>
            ) : !referenceJump && !isJaQuery && trimmedQuery.length < 2 ? (
              <p className="px-2 py-8 text-center text-sm text-muted-foreground">
                Type at least 2 characters for English search.
              </p>
            ) : waitingForHits ? (
              <SearchResultsSkeleton
                japanese={isJaQuery}
                readings={needsReadings}
              />
            ) : !referenceJump && hits.length === 0 ? (
              <p className="px-2 py-8 text-center text-sm text-muted-foreground">
                {loadError
                  ? "Search incomplete. Retry to load missing verses."
                  : "No matching verses found."}
              </p>
            ) : (
              <SearchHitList
                listRef={listRef}
                listId="search-results-list"
                idPrefix="search-hit"
                itemPaddingClassName="px-3"
                firstEnglishMinHeightClassName="min-h-[2lh]"
                referenceJump={referenceJump}
                searchJaEdition={searchJaEdition}
                hits={hits}
                activeIndex={activeIndex}
                onHoverIndex={setActiveIndex}
                searchTerms={searchTerms}
                isJaQuery={isJaQuery}
                truncated={truncated}
                onShowMore={showMore}
                onNavigateReference={(event, ref) => {
                  onClose();
                  const openInMeiji =
                    searchJaEdition === "meiji" &&
                    testamentFor(ref.book) === testaments[1];
                  if (
                    ref.book === currentBook &&
                    ref.chapter === currentChapter &&
                    openInMeiji === preferMeiji
                  ) {
                    event.preventDefault();
                    onSelectVerse(ref.verse ?? 1);
                  }
                }}
                onNavigateHit={(event, hit) => {
                  onClose();
                  if (
                    hit.book === currentBook &&
                    hit.chapter === currentChapter &&
                    hit.openInMeiji === preferMeiji
                  ) {
                    event.preventDefault();
                    onSelectVerse(hit.verse);
                  }
                }}
              />
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

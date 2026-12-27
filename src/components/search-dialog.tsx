"use client";

import { Dialog } from "@base-ui/react/dialog";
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
import { cn } from "@/lib/utils";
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
  const breakdownClass =
    "flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border/60 bg-muted/20 px-3.5 py-2 text-[0.7rem] sm:px-4";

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
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/35 px-3.5 py-2 text-xs sm:px-4">
            <div className="flex flex-wrap items-center gap-2">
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
                aria-label="Concordance breakdown by book"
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
              <>
                <ul
                  id="search-results-list"
                  ref={listRef}
                  aria-label="Search results"
                  className="space-y-1"
                >
                  {referenceJump && (
                    <li id="search-hit-ref">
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
                        onNavigate={(event) => {
                          onClose();
                          const openInMeiji =
                            searchJaEdition === "meiji" &&
                            testamentFor(referenceJump.book) === testaments[1];
                          if (
                            referenceJump.book === currentBook &&
                            referenceJump.chapter === currentChapter &&
                            openInMeiji === preferMeiji
                          ) {
                            event.preventDefault();
                            onSelectVerse(referenceJump.verse ?? 1);
                          }
                        }}
                        className={cn(
                          "flex items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-3 py-2.5 transition-colors focus-visible:outline-none",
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
                    const isSameChapter =
                      hit.book === currentBook &&
                      hit.chapter === currentChapter &&
                      hit.openInMeiji === preferMeiji;
                    const verseLabel = hit.endVerse
                      ? `${hit.verse}–${hit.endVerse}`
                      : String(hit.verse);
                    const selected = idx === activeIndex;

                    return (
                      <li
                        key={`${hit.book}-${hit.chapter}-${hit.verse}`}
                        id={`search-hit-${idx}`}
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
                          onNavigate={(event) => {
                            onClose();
                            if (isSameChapter) {
                              event.preventDefault();
                              onSelectVerse(hit.verse);
                            }
                          }}
                          className={cn(
                            "block rounded-xl px-3 py-2.5 transition-colors focus-visible:outline-none",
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
                              terms={
                                hit.matchedWord
                                  ? [hit.matchedWord]
                                  : hit.matchedIn === "ja"
                                    ? searchTerms
                                    : []
                              }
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
                              // Match the first English skeleton even when the excerpt fits on one line.
                              idx === 0 && !isJaQuery && "min-h-[2lh]",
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
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

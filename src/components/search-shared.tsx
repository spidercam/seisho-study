"use client";

import { ArrowClockwise, ArrowRight } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import type * as React from "react";
import { HighlightedText } from "@/components/highlighted-text";
import { Skeleton } from "@/components/ui/skeleton";
import japaneseNames from "@/data/japanese-book-names.json";
import {
  type BookName,
  chapterHref,
  type ParsedReference,
  type Translation,
  verseHash,
} from "@/lib/chapter";
import type {
  SearchHit,
  SearchJaEdition,
  SearchScope,
} from "@/lib/scripture-search";
import { cn } from "@/lib/utils";

const SCOPE_OPTIONS = [
  ["all", "All"],
  ["nt", "NT"],
  ["ot", "OT"],
] as const;

const EDITION_OPTIONS = [
  ["taisho", "Taishō"],
  ["meiji", "Meiji"],
] as const;

const TRANSLATION_OPTIONS = ["KJV", "BSB"] as const;

export function SearchFilterBar({
  scope,
  onScopeChange,
  searchJaEdition,
  onSearchJaEditionChange,
  searchTranslation,
  onSearchTranslationChange,
  loading,
  loadError,
  onRetry,
  hasReferenceJump,
  status,
  className,
  controlsClassName,
}: {
  scope: SearchScope;
  onScopeChange: (scope: SearchScope) => void;
  searchJaEdition: SearchJaEdition;
  onSearchJaEditionChange: (edition: SearchJaEdition) => void;
  searchTranslation: Translation;
  onSearchTranslationChange: (translation: Translation) => void;
  loading: boolean;
  loadError: boolean;
  onRetry: () => void;
  hasReferenceJump: boolean;
  status: React.ReactNode;
  className?: string;
  controlsClassName?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/35 px-3.5 py-2 text-xs",
        className,
      )}
    >
      <div
        className={cn("flex flex-wrap items-center gap-1.5", controlsClassName)}
      >
        <div
          className="inline-flex gap-0.5 rounded-lg bg-muted p-0.5"
          role="group"
          aria-label="Search scope"
        >
          {SCOPE_OPTIONS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={scope === id}
              onClick={() => onScopeChange(id)}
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
            {EDITION_OPTIONS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={searchJaEdition === id}
                onClick={() => onSearchJaEditionChange(id)}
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
          {TRANSLATION_OPTIONS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={searchTranslation === id}
              onClick={() => onSearchTranslationChange(id)}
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
        {hasReferenceJump ? (
          <span>1 passage</span>
        ) : loadError ? (
          <>
            <span>Search incomplete</span>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 rounded border border-border bg-popover px-2 py-0.5 font-medium text-foreground hover:bg-muted"
            >
              <ArrowClockwise aria-hidden className="size-3" />
              Retry
            </button>
          </>
        ) : (
          status
        )}
      </div>
    </div>
  );
}

export function SearchBookBreakdown({
  waitingForHits,
  bookBreakdown,
  bookFilter,
  totalMatches,
  onSelectBook,
  ariaLabel,
  className,
}: {
  waitingForHits: boolean;
  bookBreakdown: readonly { book: BookName; count: number }[];
  bookFilter: BookName | null;
  totalMatches: number;
  onSelectBook: (book: BookName | null) => void;
  ariaLabel: string;
  className?: string;
}) {
  const containerClass = cn(
    "flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border/60 bg-muted/20 px-3.5 py-2 text-[0.7rem]",
    className,
  );

  if (waitingForHits && !bookBreakdown.length) {
    return (
      <div className={containerClass} aria-hidden="true">
        {[1, 2, 3, 4, 5, 6].map((item) => (
          <Skeleton
            key={item}
            className="h-[calc(1lh+0.375rem)] w-24 shrink-0 rounded-full"
          />
        ))}
      </div>
    );
  }

  if (bookBreakdown.length <= 1) return null;

  return (
    <div role="group" aria-label={ariaLabel} className={containerClass}>
      <button
        type="button"
        aria-pressed={bookFilter === null}
        onClick={() => onSelectBook(null)}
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
          onClick={() => onSelectBook(bookFilter === book ? null : book)}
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
  );
}

export function SearchHitList({
  listRef,
  listId,
  listClassName,
  idPrefix,
  itemPaddingClassName = "px-3.5",
  firstEnglishMinHeightClassName,
  referenceJump,
  searchJaEdition,
  hits,
  activeIndex,
  onHoverIndex,
  searchTerms,
  isJaQuery,
  truncated,
  onShowMore,
  onNavigateReference,
  onNavigateHit,
}: {
  listRef: React.RefObject<HTMLUListElement | null>;
  listId?: string;
  listClassName?: string;
  idPrefix: string;
  itemPaddingClassName?: string;
  firstEnglishMinHeightClassName: string;
  referenceJump: ParsedReference | null;
  searchJaEdition: SearchJaEdition;
  hits: readonly SearchHit[];
  activeIndex: number;
  onHoverIndex: (index: number) => void;
  searchTerms: string[];
  isJaQuery: boolean;
  truncated: boolean;
  onShowMore: () => void;
  onNavigateReference: (
    event: { preventDefault: () => void },
    ref: ParsedReference,
  ) => void;
  onNavigateHit: (
    event: { preventDefault: () => void },
    hit: SearchHit,
  ) => void;
}) {
  return (
    <>
      <ul
        id={listId}
        ref={listRef}
        aria-label="Search results"
        className={cn("space-y-1", listClassName)}
      >
        {referenceJump && (
          <li id={`${idPrefix}-ref`}>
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
              onMouseEnter={() => onHoverIndex(0)}
              onNavigate={(event) => onNavigateReference(event, referenceJump)}
              className={cn(
                "flex items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 py-2.5 transition-colors focus-visible:outline-none",
                itemPaddingClassName,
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
              id={`${idPrefix}-${idx}`}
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
                onMouseEnter={() => onHoverIndex(idx)}
                onNavigate={(event) => onNavigateHit(event, hit)}
                className={cn(
                  "block rounded-xl py-2.5 transition-colors focus-visible:outline-none",
                  itemPaddingClassName,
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
                    idx === 0 && !isJaQuery && firstEnglishMinHeightClassName,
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
            onClick={onShowMore}
            className="rounded-lg border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-muted"
          >
            Show more matches
          </button>
        </div>
      )}
    </>
  );
}

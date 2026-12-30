"use client";

import {
  BookBookmark,
  Columns,
  List,
  MagnifyingGlass,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";
import type * as React from "react";
import { FontSettings } from "@/components/font-size";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { VerseNavigator } from "@/components/verse-navigator";
import type { BookName, Edition } from "@/lib/chapter";
import { cn } from "@/lib/utils";

type FontSettingsProps = React.ComponentProps<typeof FontSettings>;
type VerseNavigatorProps = React.ComponentProps<typeof VerseNavigator>;

export function ReaderHeader({
  book,
  chapterNumber,
  chapterCount,
  linkEdition,
  activeVerseStore,
  onSelectVerse,
  navTriggerRef,
  searchTriggerRef,
  libraryTriggerRef,
  mobileMenuTriggerRef,
  progressBarRef,
  studyCount,
  showEnglish,
  parallelLabel,
  mobileMenuOpen,
  verticalMode,
  onPrefetchSearch,
  onOpenSearch,
  onPrefetchLibrary,
  onOpenLibrary,
  onToggleEnglish,
  onPrefetchMobileMenu,
  onOpenMobileMenu,
  fontSettings,
}: {
  book: BookName;
  chapterNumber: number;
  chapterCount: number;
  linkEdition: Edition["id"] | undefined;
  activeVerseStore: VerseNavigatorProps["activeVerseStore"];
  onSelectVerse: (verse: number) => void;
  navTriggerRef: React.RefObject<HTMLButtonElement | null>;
  searchTriggerRef: React.RefObject<HTMLButtonElement | null>;
  libraryTriggerRef: React.RefObject<HTMLButtonElement | null>;
  mobileMenuTriggerRef: React.RefObject<HTMLButtonElement | null>;
  progressBarRef: React.RefObject<HTMLDivElement | null>;
  studyCount: number;
  showEnglish: boolean;
  parallelLabel: string;
  mobileMenuOpen: boolean;
  verticalMode: boolean;
  onPrefetchSearch: () => void;
  onOpenSearch: () => void;
  onPrefetchLibrary: () => void;
  onOpenLibrary: () => void;
  onToggleEnglish: () => void;
  onPrefetchMobileMenu: () => void;
  onOpenMobileMenu: () => void;
  fontSettings: FontSettingsProps;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/75 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
        {/* Left: Title + live synced chapter/verse navigator */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Link
            href="/"
            className="hidden shrink-0 items-baseline gap-2 whitespace-nowrap transition-opacity hover:opacity-80 sm:flex"
            title="Seisho Study — Home"
          >
            <span className="font-en-serif text-base font-medium text-foreground">
              Seisho Study
            </span>
            <span className="text-border" aria-hidden>
              /
            </span>
          </Link>

          <VerseNavigator
            chapterCount={chapterCount}
            book={book}
            chapterNumber={chapterNumber}
            activeVerseStore={activeVerseStore}
            linkEdition={linkEdition}
            onSelectVerse={onSelectVerse}
            buttonRef={navTriggerRef}
          />
        </div>

        {/* Right: Search + desktop tools + mobile hamburger menu */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            ref={searchTriggerRef}
            variant="outline"
            size="icon"
            className="size-10 sm:size-8.5"
            aria-label="Search Japanese or English scripture"
            title="Search scripture (/ or ⌘K / Ctrl+K)"
            onPointerEnter={onPrefetchSearch}
            onClick={onOpenSearch}
          >
            <MagnifyingGlass aria-hidden className="size-4 sm:size-3.5" />
          </Button>

          <div className="hidden items-center gap-2 sm:flex">
            <Button
              ref={libraryTriggerRef}
              variant="outline"
              size="icon"
              className="relative size-8.5"
              aria-label="Study library — bookmarks, vocabulary, and offline books"
              title="Study library (v)"
              onPointerEnter={onPrefetchLibrary}
              onClick={onOpenLibrary}
            >
              <BookBookmark aria-hidden className="size-3.5" />
              {studyCount > 0 && (
                <span
                  aria-hidden
                  className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[0.6rem] font-semibold text-primary-foreground tabular-nums"
                >
                  {studyCount}
                </span>
              )}
            </Button>

            <Button
              variant="outline"
              size="sm"
              aria-pressed={showEnglish}
              aria-label={`${showEnglish ? "Hide" : "Show"} ${parallelLabel} parallel column`}
              title={`${showEnglish ? "Hide" : "Show"} parallel column (p)`}
              className="parallel-toggle h-8.5 gap-1.5 px-2.5 text-xs font-medium"
              onClick={onToggleEnglish}
            >
              <Columns aria-hidden className="size-3.5" />
              <span>Parallel</span>
            </Button>

            <FontSettings {...fontSettings} />

            <ThemeToggle />
          </div>

          <Button
            ref={mobileMenuTriggerRef}
            variant="outline"
            size="icon"
            className="relative size-10 sm:hidden"
            aria-label="Open reader menu"
            aria-expanded={mobileMenuOpen}
            aria-haspopup="dialog"
            onPointerEnter={onPrefetchMobileMenu}
            onClick={onOpenMobileMenu}
          >
            <List aria-hidden className="size-4.5" />
            {studyCount > 0 && (
              <span
                aria-hidden
                className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary"
              />
            )}
          </Button>
        </div>
      </div>

      {/* Reading progress hairline */}
      <div className="h-[2px] w-full bg-transparent" aria-hidden>
        <div
          ref={progressBarRef}
          className={cn(
            "reader-progress h-full w-full bg-primary/70 will-change-transform",
            verticalMode ? "origin-right" : "origin-left",
          )}
          style={{ transform: "scaleX(0)" }}
        />
      </div>
    </header>
  );
}

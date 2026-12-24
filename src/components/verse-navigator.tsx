"use client";

import { BookOpen, CaretDown } from "@phosphor-icons/react/ssr";
import type * as React from "react";
import { lazy, Suspense, useRef, useState, useSyncExternalStore } from "react";
import { buttonVariants } from "@/components/ui/button";
import { loadVerseCounts } from "@/lib/assets";
import {
  type BookName,
  chapterHref,
  type Edition,
  verseHash,
} from "@/lib/chapter";
import { cn } from "@/lib/utils";

export { chapterHref, verseHash };

const VerseNavigatorPanel = lazy(() =>
  import("@/components/verse-navigator-panel").then((mod) => ({
    default: mod.VerseNavigatorPanel,
  })),
);

export const shortNames: Partial<Record<BookName, string>> = {
  Deuteronomy: "Deut.",
  "1 Chronicles": "1 Chron.",
  "2 Chronicles": "2 Chron.",
  Psalms: "Ps.",
  Proverbs: "Prov.",
  Ecclesiastes: "Eccl.",
  "Song of Solomon": "Song",
  Jeremiah: "Jer.",
  Lamentations: "Lam.",
  Habakkuk: "Hab.",
  Zephaniah: "Zeph.",
  Zechariah: "Zech.",
  Matthew: "Matt.",
  "1 Corinthians": "1 Cor.",
  "2 Corinthians": "2 Cor.",
  Galatians: "Gal.",
  Ephesians: "Eph.",
  Philippians: "Phil.",
  Colossians: "Col.",
  "1 Thessalonians": "1 Thes.",
  "2 Thessalonians": "2 Thes.",
  "1 Timothy": "1 Tim.",
  "2 Timothy": "2 Tim.",
  Philemon: "Philem.",
  Hebrews: "Heb.",
  "1 Peter": "1 Pet.",
  "2 Peter": "2 Pet.",
  Revelation: "Rev.",
};

export function BookLabel({ book }: { book: BookName }) {
  const short = shortNames[book];
  if (!short) return book;
  return (
    <>
      <span className="sm:hidden">{short}</span>
      <span className="hidden sm:inline">{book}</span>
    </>
  );
}

export type ActiveVerseStore = {
  get: () => number;
  subscribe: (listener: () => void) => () => void;
};

export function VerseNavigator({
  book,
  chapterNumber,
  chapterCount,
  activeVerseStore,
  linkEdition,
  onSelectVerse,
  buttonRef,
}: {
  book: BookName;
  chapterNumber: number;
  chapterCount: number;
  activeVerseStore: ActiveVerseStore;
  linkEdition?: Edition["id"];
  onSelectVerse: (verse: number) => void;
  buttonRef?: React.RefObject<HTMLButtonElement | null>;
}) {
  const activeVerse = useSyncExternalStore(
    activeVerseStore.subscribe,
    activeVerseStore.get,
    () => 1,
  );
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const internalRef = useRef<HTMLButtonElement>(null);
  const triggerRef = buttonRef ?? internalRef;

  const warm = () => {
    setMounted(true);
    void loadVerseCounts();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-popup-open={open ? "" : undefined}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "h-10 gap-1.5 rounded-full data-popup-open:bg-muted border border-border/75 bg-card/75 px-3 text-foreground hover:bg-muted/80 sm:h-8.5 sm:px-2.5",
        )}
        aria-label={`Jump to book, chapter or verse, currently ${book} ${chapterNumber}:${activeVerse}`}
        onPointerEnter={warm}
        onFocus={warm}
        onClick={() => {
          warm();
          setOpen((prev) => !prev);
        }}
      >
        <BookOpen
          aria-hidden
          className="hidden size-3.5 text-primary min-[380px]:block"
        />
        <span className="font-serif text-sm font-medium">
          <BookLabel book={book} /> {chapterNumber}
          <span className="text-muted-foreground">:</span>
          <span className="inline-block min-w-[2ch] text-left text-foreground tabular-nums">
            {activeVerse}
          </span>
        </span>
        <CaretDown
          aria-hidden
          className={cn(
            "size-3.5 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {mounted && (
        <Suspense fallback={null}>
          <VerseNavigatorPanel
            open={open}
            onOpenChange={setOpen}
            anchorRef={triggerRef}
            book={book}
            chapterNumber={chapterNumber}
            chapterCount={chapterCount}
            activeVerse={activeVerse}
            linkEdition={linkEdition}
            onSelectVerse={onSelectVerse}
          />
        </Suspense>
      )}
    </>
  );
}

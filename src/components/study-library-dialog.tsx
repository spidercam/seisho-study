"use client";

import { Dialog } from "@base-ui/react/dialog";
import { BookBookmark, X } from "@phosphor-icons/react/ssr";
import type * as React from "react";
import { useEffect, useState } from "react";
import { ReadingPlansPanel } from "@/components/reading-plans-panel";
import { StudyLibraryBookmarksTab } from "@/components/study-library-bookmarks-tab";
import { StudyLibraryNotesTab } from "@/components/study-library-notes-tab";
import { StudyLibraryOfflineTab } from "@/components/study-library-offline-tab";
import { StudyLibraryVocabTab } from "@/components/study-library-vocab-tab";
import type {
  ReadingPlanId,
  SavedWord,
  VerseBookmark,
  VerseHighlight,
  VerseNote,
} from "@/hooks/use-study-library";
import { loadVerseCounts } from "@/lib/assets";
import type { BookName, Edition } from "@/lib/chapter";
import type { SrsRating } from "@/lib/flashcards";
import { cn } from "@/lib/utils";

type LibraryTab = "bookmarks" | "notes" | "vocab" | "plans" | "offline";

export function StudyLibraryDialog({
  open,
  onClose,
  triggerRef,
  currentBook,
  currentChapter,
  linkEdition,
  bookmarks,
  savedWords,
  notes,
  highlights,
  completedChapters,
  activePlanId,
  onRemoveBookmark,
  onRemoveWord,
  onReviewWord,
  onDeleteNote,
  onRemoveHighlight,
  onToggleChapterComplete,
  onSelectPlan,
  onExportBackup,
  onImportBackup,
  onSelectVerse,
}: {
  open: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLElement | null>;
  currentBook: BookName;
  currentChapter: number;
  linkEdition?: Edition["id"];
  bookmarks: VerseBookmark[];
  savedWords: SavedWord[];
  notes: VerseNote[];
  highlights: VerseHighlight[];
  completedChapters: string[];
  activePlanId: ReadingPlanId;
  onRemoveBookmark: (book: BookName, chapter: number, verse: number) => void;
  onRemoveWord: (key: string) => void;
  onReviewWord: (key: string, rating: SrsRating) => void;
  onDeleteNote: (
    book: BookName,
    chapter: number,
    verse: number,
    end?: number,
  ) => void;
  onRemoveHighlight: (book: BookName, chapter: number, verse: number) => void;
  onToggleChapterComplete: (book: BookName, chapter: number) => void;
  onSelectPlan: (planId: ReadingPlanId) => void;
  onExportBackup: () => string;
  onImportBackup: (
    jsonText: string,
    mode: "merge" | "replace",
  ) => {
    bookmarks: number;
    savedWords: number;
    notes: number;
    highlights: number;
    completedChapters: number;
  };
  onSelectVerse: (verse: number) => void;
}) {
  const [tab, setTab] = useState<LibraryTab>("bookmarks");
  const [flashcardsMode, setFlashcardsMode] = useState(false);
  const [verseCounts, setVerseCounts] = useState<Record<
    BookName,
    number[]
  > | null>(null);

  useEffect(() => {
    if (!open) return;
    if (window.location.hash === "#review") {
      setTab("vocab");
      setFlashcardsMode(true);
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
    }
    loadVerseCounts()
      .then(setVerseCounts)
      .catch(() => {});
  }, [open]);

  const notesAndHighlightsCount = notes.length + highlights.length;

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setFlashcardsMode(false);
          onClose();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-[2px] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          finalFocus={triggerRef}
          aria-label="Study library"
          className="fixed top-[min(9vh,4rem)] left-1/2 z-50 flex max-h-[min(82dvh,44rem)] w-[min(44rem,calc(100vw-1.5rem))] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl outline-none transition-all duration-150 data-ending-style:scale-98 data-ending-style:opacity-0 data-starting-style:scale-98 data-starting-style:opacity-0"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <BookBookmark aria-hidden className="size-4 text-primary" />
              <Dialog.Title className="font-en-serif text-base font-semibold">
                Study Library
              </Dialog.Title>
            </div>
            <Dialog.Close
              aria-label="Close study library"
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X aria-hidden className="size-4" />
            </Dialog.Close>
          </div>

          <div
            role="tablist"
            aria-label="Study library sections"
            className="flex gap-1 overflow-x-auto border-b border-border/70 bg-muted/35 px-4 py-2 text-xs"
          >
            {(
              [
                ["bookmarks", `Bookmarks (${bookmarks.length})`],
                ["notes", `Notes (${notesAndHighlightsCount})`],
                ["vocab", `Vocabulary (${savedWords.length})`],
                ["plans", `Plans (${completedChapters.length})`],
                ["offline", `Offline & Backup`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => {
                  setTab(id);
                  if (id !== "vocab") setFlashcardsMode(false);
                }}
                className={cn(
                  "shrink-0 rounded-lg px-3 py-1.5 font-medium transition-colors",
                  tab === id
                    ? "bg-popover text-primary shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
            {tab === "bookmarks" && (
              <StudyLibraryBookmarksTab
                bookmarks={bookmarks}
                verseCounts={verseCounts}
                currentBook={currentBook}
                currentChapter={currentChapter}
                linkEdition={linkEdition}
                onRemoveBookmark={onRemoveBookmark}
                onSelectVerse={onSelectVerse}
                onClose={onClose}
              />
            )}

            {tab === "notes" && (
              <StudyLibraryNotesTab
                notes={notes}
                highlights={highlights}
                verseCounts={verseCounts}
                currentBook={currentBook}
                currentChapter={currentChapter}
                linkEdition={linkEdition}
                onDeleteNote={onDeleteNote}
                onRemoveHighlight={onRemoveHighlight}
                onSelectVerse={onSelectVerse}
                onClose={onClose}
              />
            )}

            {tab === "vocab" && (
              <StudyLibraryVocabTab
                savedWords={savedWords}
                verseCounts={verseCounts}
                currentBook={currentBook}
                currentChapter={currentChapter}
                linkEdition={linkEdition}
                flashcardsMode={flashcardsMode}
                onSetFlashcardsMode={setFlashcardsMode}
                onRemoveWord={onRemoveWord}
                onReviewWord={onReviewWord}
                onSelectVerse={onSelectVerse}
                onClose={onClose}
              />
            )}

            {tab === "plans" && (
              <ReadingPlansPanel
                completedChapters={completedChapters}
                activePlanId={activePlanId}
                verseCounts={verseCounts}
                linkEdition={linkEdition}
                onSelectPlan={onSelectPlan}
                onToggleChapter={onToggleChapterComplete}
                onCloseDialog={onClose}
              />
            )}

            {tab === "offline" && (
              <StudyLibraryOfflineTab
                currentBook={currentBook}
                verseCounts={verseCounts}
                onExportBackup={onExportBackup}
                onImportBackup={onImportBackup}
              />
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

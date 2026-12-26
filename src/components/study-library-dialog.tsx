"use client";

import { Dialog } from "@base-ui/react/dialog";
import {
  BookBookmark,
  BookmarkSimple,
  Check,
  CloudArrowDown,
  DownloadSimple,
  MagnifyingGlass,
  Note,
  Stack,
  Trash,
  UploadSimple,
  X,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";
import type * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ReadingPlansPanel } from "@/components/reading-plans-panel";
import { VocabFlashcards } from "@/components/vocab-flashcards";
import japaneseNames from "@/data/japanese-book-names.json";
import type {
  HighlightColor,
  ReadingPlanId,
  SavedWord,
  VerseBookmark,
  VerseHighlight,
  VerseNote,
} from "@/hooks/use-study-library";
import { loadVerseCounts } from "@/lib/assets";
import {
  type BookName,
  chapterHref,
  type Edition,
  normalizeJapaneseSearch,
  parseVerseReference,
  testaments,
  verseHash,
} from "@/lib/chapter";
import { isCardDue, type SrsRating } from "@/lib/flashcards";
import {
  clearAllOfflineDownloads,
  downloadBooksOffline,
  isOfflineCacheSupported,
  type OfflineProgress,
  readOfflineBooks,
  removeBookOffline,
} from "@/lib/offline";
import {
  formatVocabularyAnkiTsv,
  formatVocabularyCsv,
} from "@/lib/study-export";
import { cn } from "@/lib/utils";

type LibraryTab = "bookmarks" | "notes" | "vocab" | "plans" | "offline";

const GOSPELS: readonly BookName[] = ["Matthew", "Mark", "Luke", "John"];

const HIGHLIGHT_DOT: Record<HighlightColor, string> = {
  yellow: "bg-amber-400 dark:bg-amber-300",
  green: "bg-emerald-400 dark:bg-emerald-400",
  blue: "bg-sky-400 dark:bg-sky-400",
  rose: "bg-rose-400 dark:bg-rose-400",
};

function triggerTextDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function filterLibrary<
  T extends VerseBookmark | SavedWord | VerseNote | VerseHighlight,
>(items: T[], query: string, counts: Record<BookName, number[]> | null) {
  const q = normalizeJapaneseSearch(query);
  if (!q) return items;
  const ref = counts && parseVerseReference(query, counts, japaneseNames);
  return items.filter((item) => {
    const { book, chapter, verse } = item;
    if (ref)
      return (
        book === ref.book &&
        chapter === ref.chapter &&
        (ref.verse === undefined || verse === ref.verse)
      );
    const location = `${chapter}:${verse}`;
    const fields = [
      `${book} ${location}`,
      `${japaneseNames[book]} ${location}`,
    ];
    if ("lemma" in item) fields.push(item.lemma, item.reading, ...item.senses);
    if ("text" in item) fields.push(item.text);
    if ("color" in item) fields.push(item.color);
    if ("snippet" in item && item.snippet) fields.push(item.snippet);
    return fields.some((field) => normalizeJapaneseSearch(field).includes(q));
  });
}

const PAGE_SIZE = 25;

function LibraryList<T>({
  items,
  label,
  className,
  children,
}: {
  items: T[];
  label: string;
  className: string;
  children: (item: T) => React.ReactNode;
}) {
  const [page, setPage] = useState(1);
  const list = useRef<HTMLDivElement>(null);
  const pages = Math.ceil(items.length / PAGE_SIZE);
  // Removing the last item on a page should reveal the preceding page.
  const current = Math.min(page, pages);
  const start = (current - 1) * PAGE_SIZE;

  function goTo(next: number) {
    setPage(next);
    list.current?.scrollIntoView({ block: "start" });
  }

  return (
    <div ref={list}>
      {pages > 1 && (
        <nav
          aria-label={`${label} pagination`}
          className="sticky -top-4 z-10 flex items-center justify-between gap-2 bg-popover py-2 text-xs"
        >
          <button
            type="button"
            disabled={current === 1}
            onClick={() => goTo(current - 1)}
            className="h-8 rounded-lg border border-border px-2 hover:bg-muted disabled:opacity-50"
          >
            Previous
          </button>
          <span role="status" className="text-center tabular-nums">
            <span className="sr-only">{label} </span>
            {start + 1}–{Math.min(start + PAGE_SIZE, items.length)} of{" "}
            {items.length}
          </span>
          <button
            type="button"
            disabled={current === pages}
            onClick={() => goTo(current + 1)}
            className="h-8 rounded-lg border border-border px-2 hover:bg-muted disabled:opacity-50"
          >
            Next
          </button>
        </nav>
      )}
      <ul aria-label={label} className={className}>
        {items.slice(start, start + PAGE_SIZE).map(children)}
      </ul>
    </div>
  );
}

function LibraryFilter({
  value,
  onChange,
  label,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
}) {
  return (
    <label className="flex h-9 min-w-44 flex-1 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 focus-within:ring-2 focus-within:ring-ring">
      <MagnifyingGlass
        aria-hidden
        className="size-3.5 shrink-0 text-muted-foreground"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="w-full min-w-0 bg-transparent text-xs outline-none"
      />
    </label>
  );
}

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
  const [bookmarkFilter, setBookmarkFilter] = useState("");
  const [notesFilter, setNotesFilter] = useState("");
  const [vocabFilter, setVocabFilter] = useState("");
  const [flashcardsMode, setFlashcardsMode] = useState(false);

  const [offlineBooks, setOfflineBooks] = useState<BookName[]>([]);
  const [verseCounts, setVerseCounts] = useState<Record<
    BookName,
    number[]
  > | null>(null);
  const [downloadingLabel, setDownloadingLabel] = useState<string | null>(null);
  const [progress, setProgress] = useState<OfflineProgress | null>(null);
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [backupStatus, setBackupStatus] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    setOfflineBooks(readOfflineBooks());
    setBackupStatus(null);
    loadVerseCounts()
      .then(setVerseCounts)
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const filteredBookmarks = useMemo(
    () => filterLibrary(bookmarks, bookmarkFilter, verseCounts),
    [bookmarks, bookmarkFilter, verseCounts],
  );
  const filteredWords = useMemo(
    () => filterLibrary(savedWords, vocabFilter, verseCounts),
    [savedWords, vocabFilter, verseCounts],
  );
  const filteredNotes = useMemo(
    () => filterLibrary(notes, notesFilter, verseCounts),
    [notes, notesFilter, verseCounts],
  );
  const filteredHighlights = useMemo(
    () => filterLibrary(highlights, notesFilter, verseCounts),
    [highlights, notesFilter, verseCounts],
  );

  const dueCount = useMemo(
    () => savedWords.filter((word) => isCardDue(word.srs)).length,
    [savedWords],
  );

  const startDownload = async (label: string, books: readonly BookName[]) => {
    if (!verseCounts || downloadingLabel) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setDownloadingLabel(label);
    setOfflineError(null);
    setProgress({ done: 0, total: 1 });
    try {
      const updated = await downloadBooksOffline(
        books,
        verseCounts,
        setProgress,
        controller.signal,
      );
      setOfflineBooks(updated);
    } catch (error) {
      controller.abort();
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setOfflineError(
          error instanceof Error ? error.message : "Download failed.",
        );
      }
    } finally {
      setDownloadingLabel(null);
      setProgress(null);
    }
  };

  const handleRemoveOffline = async (book: BookName) => {
    if (!verseCounts) return;
    const updated = await removeBookOffline(book, verseCounts[book].length);
    setOfflineBooks(updated);
  };

  const handleClearOffline = async () => {
    const updated = await clearAllOfflineDownloads();
    setOfflineBooks(updated);
  };

  const handleExportBackup = () => {
    const date = new Date().toISOString().slice(0, 10);
    triggerTextDownload(
      `seisho-study-backup-${date}.json`,
      onExportBackup(),
      "application/json;charset=utf-8",
    );
    setBackupStatus({ kind: "ok", text: "Backup file downloaded." });
  };

  const handleImportFile = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const summary = onImportBackup(text, importMode);
      setBackupStatus({
        kind: "ok",
        text: `Restored (${importMode}): ${summary.bookmarks} bookmarks, ${summary.notes} notes, ${summary.highlights} highlights, ${summary.savedWords} words, ${summary.completedChapters} chapters.`,
      });
    } catch (error) {
      setBackupStatus({
        kind: "error",
        text:
          error instanceof Error
            ? error.message
            : "Could not read backup file.",
      });
    }
  };

  const cacheSupported = isOfflineCacheSupported();
  const isCurrentBookOffline = offlineBooks.includes(currentBook);
  const allGospelsOffline = GOSPELS.every((b) => offlineBooks.includes(b));
  const allNtOffline = testaments[1].books.every((b) =>
    offlineBooks.includes(b),
  );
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
            {tab === "bookmarks" &&
              (bookmarks.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  <BookmarkSimple
                    aria-hidden
                    className="mx-auto mb-2.5 size-6 opacity-40"
                  />
                  <p>No bookmarked verses yet.</p>
                  <p className="mt-1 text-xs">
                    Hover or focus any verse number and click the bookmark icon
                    to save it here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <LibraryFilter
                    value={bookmarkFilter}
                    onChange={setBookmarkFilter}
                    label="Filter bookmarks"
                    placeholder="Filter by book, reference, or Japanese text…"
                  />
                  {filteredBookmarks.length === 0 ? (
                    <p
                      role="status"
                      className="py-6 text-center text-sm text-muted-foreground"
                    >
                      No matching bookmarks.
                    </p>
                  ) : (
                    <LibraryList
                      key={bookmarkFilter}
                      items={filteredBookmarks}
                      label="Bookmarks"
                      className="space-y-1.5"
                    >
                      {(item) => {
                        const isSameChapter =
                          item.book === currentBook &&
                          item.chapter === currentChapter;
                        return (
                          <li
                            key={`${item.book}-${item.chapter}-${item.verse}`}
                            className="flex items-start justify-between gap-2 rounded-xl border border-border/70 bg-card/60 px-3 py-2.5"
                          >
                            <Link
                              href={
                                chapterHref(
                                  item.book,
                                  item.chapter,
                                  linkEdition,
                                ) + verseHash(item.verse)
                              }
                              prefetch={false}
                              onNavigate={(event) => {
                                onClose();
                                if (isSameChapter) {
                                  event.preventDefault();
                                  onSelectVerse(item.verse);
                                }
                              }}
                              className="min-w-0 flex-1 hover:text-primary"
                            >
                              <div className="flex items-baseline gap-2">
                                <span className="text-sm font-semibold text-primary">
                                  {item.book} {item.chapter}:{item.verse}
                                </span>
                                <span
                                  lang="ja"
                                  className="font-serif text-xs text-muted-foreground"
                                >
                                  {japaneseNames[item.book]}
                                </span>
                              </div>
                              {item.snippet && (
                                <p
                                  lang="ja"
                                  className="mt-1 line-clamp-1 font-serif text-sm text-foreground/85"
                                >
                                  {item.snippet}
                                </p>
                              )}
                            </Link>
                            <button
                              type="button"
                              onClick={() =>
                                onRemoveBookmark(
                                  item.book,
                                  item.chapter,
                                  item.verse,
                                )
                              }
                              aria-label={`Remove bookmark ${item.book} ${item.chapter}:${item.verse}`}
                              className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
                            >
                              <Trash aria-hidden className="size-3.5" />
                            </button>
                          </li>
                        );
                      }}
                    </LibraryList>
                  )}
                </div>
              ))}

            {tab === "notes" &&
              (notesAndHighlightsCount === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  <Note
                    aria-hidden
                    className="mx-auto mb-2.5 size-6 opacity-40"
                  />
                  <p>No verse notes or highlights yet.</p>
                  <p className="mt-1 text-xs">
                    Click the note icon beside any verse in the reader to add a
                    highlight color or personal study note.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <LibraryFilter
                    value={notesFilter}
                    onChange={setNotesFilter}
                    label="Filter notes and highlights"
                    placeholder="Filter by reference, note text, or color…"
                  />

                  {filteredNotes.length === 0 &&
                  filteredHighlights.length === 0 ? (
                    <p
                      role="status"
                      className="py-6 text-center text-sm text-muted-foreground"
                    >
                      No matching notes or highlights.
                    </p>
                  ) : (
                    <>
                      {filteredNotes.length > 0 && (
                        <div className="space-y-2">
                          <h3 className="text-[0.7rem] font-semibold tracking-wide text-muted-foreground uppercase">
                            Personal Notes ({filteredNotes.length})
                          </h3>
                          <LibraryList
                            key={notesFilter}
                            items={filteredNotes}
                            label="Notes"
                            className="space-y-2"
                          >
                            {(item) => {
                              const hash = item.end
                                ? `#v${item.verse}-${item.end}`
                                : verseHash(item.verse);
                              const isSameChapter =
                                item.book === currentBook &&
                                item.chapter === currentChapter;
                              return (
                                <li
                                  key={`note-${item.book}-${item.chapter}-${item.verse}-${item.end ?? ""}`}
                                  className="flex items-start justify-between gap-2 rounded-xl border border-border/70 bg-card/60 px-3 py-2.5"
                                >
                                  <Link
                                    href={
                                      chapterHref(
                                        item.book,
                                        item.chapter,
                                        linkEdition,
                                      ) + hash
                                    }
                                    prefetch={false}
                                    onNavigate={(event) => {
                                      onClose();
                                      if (isSameChapter && item.end) {
                                        event.preventDefault();
                                        window.location.hash = hash;
                                      } else if (isSameChapter) {
                                        event.preventDefault();
                                        onSelectVerse(item.verse);
                                      }
                                    }}
                                    className="min-w-0 flex-1 hover:text-primary"
                                  >
                                    <div className="flex items-baseline gap-2">
                                      <span className="text-sm font-semibold text-primary">
                                        {item.book} {item.chapter}:{item.verse}
                                        {item.end ? `–${item.end}` : ""}
                                      </span>
                                      <span
                                        lang="ja"
                                        className="font-serif text-xs text-muted-foreground"
                                      >
                                        {japaneseNames[item.book]}
                                      </span>
                                    </div>
                                    <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-foreground">
                                      {item.text}
                                    </p>
                                    {item.snippet && (
                                      <p
                                        lang="ja"
                                        className="mt-1 line-clamp-1 font-serif text-xs text-muted-foreground"
                                      >
                                        {item.snippet}
                                      </p>
                                    )}
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onDeleteNote(
                                        item.book,
                                        item.chapter,
                                        item.verse,
                                        item.end,
                                      )
                                    }
                                    aria-label={`Delete note for ${item.book} ${item.chapter}:${item.verse}${item.end ? `–${item.end}` : ""}`}
                                    className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
                                  >
                                    <Trash aria-hidden className="size-3.5" />
                                  </button>
                                </li>
                              );
                            }}
                          </LibraryList>
                        </div>
                      )}

                      {filteredHighlights.length > 0 && (
                        <div className="space-y-2">
                          <h3 className="text-[0.7rem] font-semibold tracking-wide text-muted-foreground uppercase">
                            Highlights ({filteredHighlights.length})
                          </h3>
                          <LibraryList
                            key={notesFilter}
                            items={filteredHighlights}
                            label="Highlights"
                            className="space-y-1.5"
                          >
                            {(item) => {
                              const isSameChapter =
                                item.book === currentBook &&
                                item.chapter === currentChapter;
                              return (
                                <li
                                  key={`hl-${item.book}-${item.chapter}-${item.verse}`}
                                  className="flex items-start justify-between gap-2 rounded-xl border border-border/70 bg-card/60 px-3 py-2"
                                >
                                  <Link
                                    href={
                                      chapterHref(
                                        item.book,
                                        item.chapter,
                                        linkEdition,
                                      ) + verseHash(item.verse)
                                    }
                                    prefetch={false}
                                    onNavigate={(event) => {
                                      onClose();
                                      if (isSameChapter) {
                                        event.preventDefault();
                                        onSelectVerse(item.verse);
                                      }
                                    }}
                                    className="min-w-0 flex-1 hover:text-primary"
                                  >
                                    <div className="flex items-center gap-2">
                                      <span
                                        aria-hidden
                                        className={cn(
                                          "size-2.5 shrink-0 rounded-full",
                                          HIGHLIGHT_DOT[item.color],
                                        )}
                                      />
                                      <span className="text-sm font-semibold text-primary">
                                        {item.book} {item.chapter}:{item.verse}
                                      </span>
                                      <span
                                        lang="ja"
                                        className="font-serif text-xs text-muted-foreground"
                                      >
                                        {japaneseNames[item.book]}
                                      </span>
                                    </div>
                                    {item.snippet && (
                                      <p
                                        lang="ja"
                                        className="mt-1 line-clamp-1 font-serif text-xs text-foreground/85"
                                      >
                                        {item.snippet}
                                      </p>
                                    )}
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onRemoveHighlight(
                                        item.book,
                                        item.chapter,
                                        item.verse,
                                      )
                                    }
                                    aria-label={`Remove highlight for ${item.book} ${item.chapter}:${item.verse}`}
                                    className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
                                  >
                                    <Trash aria-hidden className="size-3.5" />
                                  </button>
                                </li>
                              );
                            }}
                          </LibraryList>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))}

            {tab === "vocab" &&
              (flashcardsMode ? (
                <VocabFlashcards
                  words={savedWords}
                  currentBook={currentBook}
                  currentChapter={currentChapter}
                  linkEdition={linkEdition}
                  onReview={onReviewWord}
                  onSelectVerse={onSelectVerse}
                  onCloseDialog={onClose}
                  onExitReview={() => setFlashcardsMode(false)}
                />
              ) : (
                <div className="space-y-3">
                  {savedWords.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <LibraryFilter
                        value={vocabFilter}
                        onChange={setVocabFilter}
                        label="Filter saved vocabulary"
                        placeholder="Filter saved words…"
                      />
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setFlashcardsMode(true)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                        >
                          <Stack aria-hidden className="size-3.5" />
                          <span>
                            Flashcards{dueCount > 0 ? ` (${dueCount} due)` : ""}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            triggerTextDownload(
                              "seisho-study-vocabulary.csv",
                              formatVocabularyCsv(savedWords),
                              "text/csv;charset=utf-8",
                            )
                          }
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:border-primary/50 hover:bg-muted"
                        >
                          <DownloadSimple aria-hidden className="size-3.5" />
                          CSV
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            triggerTextDownload(
                              "seisho-study-anki.tsv",
                              formatVocabularyAnkiTsv(savedWords),
                              "text/tab-separated-values;charset=utf-8",
                            )
                          }
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-2.5 text-xs font-medium text-primary hover:bg-primary/15"
                        >
                          <DownloadSimple aria-hidden className="size-3.5" />
                          Anki TSV
                        </button>
                      </div>
                    </div>
                  )}

                  {savedWords.length === 0 ? (
                    <div className="py-10 text-center text-sm text-muted-foreground">
                      <BookBookmark
                        aria-hidden
                        className="mx-auto mb-2.5 size-6 opacity-40"
                      />
                      <p>No saved vocabulary yet.</p>
                      <p className="mt-1 text-xs">
                        Tap any underlined kanji in the reader and click{" "}
                        <span className="font-medium text-foreground">
                          Save
                        </span>{" "}
                        to build your classical Japanese wordbook and review
                        with flashcards.
                      </p>
                    </div>
                  ) : filteredWords.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      No saved words match &ldquo;{vocabFilter}&rdquo;.
                    </p>
                  ) : (
                    <LibraryList
                      key={vocabFilter}
                      items={filteredWords}
                      label="Vocabulary"
                      className="space-y-2"
                    >
                      {(word) => {
                        const isSameChapter =
                          word.book === currentBook &&
                          word.chapter === currentChapter;
                        return (
                          <li
                            key={word.key}
                            className="rounded-xl border border-border/70 bg-card/60 px-3 py-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-baseline gap-2">
                                  <span
                                    lang="ja"
                                    className="font-serif text-lg font-medium text-foreground"
                                  >
                                    {word.lemma}
                                  </span>
                                  {word.reading &&
                                    word.reading !== word.lemma && (
                                      <span
                                        lang="ja"
                                        className="font-serif text-sm text-muted-foreground"
                                      >
                                        {word.reading}
                                      </span>
                                    )}
                                  <span className="rounded bg-muted px-1.5 py-0.5 text-[0.65rem] font-medium text-muted-foreground">
                                    {word.pos}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs leading-relaxed text-foreground/90">
                                  {word.senses.join("; ")}
                                </p>
                                <Link
                                  href={
                                    chapterHref(
                                      word.book,
                                      word.chapter,
                                      linkEdition,
                                    ) + verseHash(word.verse)
                                  }
                                  prefetch={false}
                                  onNavigate={(event) => {
                                    onClose();
                                    if (isSameChapter) {
                                      event.preventDefault();
                                      onSelectVerse(word.verse);
                                    }
                                  }}
                                  className="mt-1.5 inline-block text-[0.7rem] font-medium text-primary hover:underline"
                                >
                                  {word.book} {word.chapter}:{word.verse}
                                </Link>
                              </div>
                              <button
                                type="button"
                                onClick={() => onRemoveWord(word.key)}
                                aria-label={`Remove ${word.lemma} from vocabulary`}
                                className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
                              >
                                <Trash aria-hidden className="size-3.5" />
                              </button>
                            </div>
                          </li>
                        );
                      }}
                    </LibraryList>
                  )}
                </div>
              ))}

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
              <div className="space-y-5">
                {/* Backup & Restore section */}
                <section
                  aria-labelledby="backup-restore-heading"
                  className="space-y-3 rounded-xl border border-border/80 bg-card/70 p-3.5"
                >
                  <div>
                    <h3
                      id="backup-restore-heading"
                      className="text-xs font-semibold tracking-wide text-foreground uppercase"
                    >
                      Backup &amp; Restore
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Export your bookmarks, personal notes, highlights, saved
                      known words, vocabulary (with flashcard progress), and
                      reading plans as a JSON file to transfer or back up across
                      devices.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExportBackup}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 text-xs font-medium text-primary hover:bg-primary/15"
                    >
                      <DownloadSimple aria-hidden className="size-3.5" />
                      Export Backup JSON
                    </button>

                    <div
                      role="group"
                      aria-label="Restore mode"
                      className="inline-flex rounded-lg border border-border bg-muted/60 p-0.5 text-[0.7rem]"
                    >
                      {(["merge", "replace"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          aria-pressed={importMode === mode}
                          onClick={() => setImportMode(mode)}
                          className={cn(
                            "rounded-md px-2 py-1 font-medium capitalize transition-colors",
                            importMode === mode
                              ? "bg-popover text-primary shadow-xs"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportFile}
                      aria-label="Import study backup JSON"
                      className="sr-only"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:border-primary/50 hover:bg-muted"
                    >
                      <UploadSimple aria-hidden className="size-3.5" />
                      Restore JSON
                    </button>
                  </div>

                  {backupStatus && (
                    <p
                      role="status"
                      className={cn(
                        "text-xs",
                        backupStatus.kind === "error"
                          ? "text-destructive"
                          : "text-primary",
                      )}
                    >
                      {backupStatus.text}
                    </p>
                  )}
                </section>

                {/* Offline Downloads section */}
                <section
                  aria-labelledby="offline-books-heading"
                  className="space-y-3"
                >
                  <div>
                    <h3
                      id="offline-books-heading"
                      className="text-xs font-semibold tracking-wide text-foreground uppercase"
                    >
                      Offline Books ({offlineBooks.length})
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Download books to a pinned offline cache (chapters,
                      dictionary glosses, BSB, and Meiji NT editions) so they
                      remain available even without a connection.
                    </p>
                  </div>

                  {!cacheSupported ? (
                    <p className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                      Offline cache storage is not available in this browser
                      context.
                    </p>
                  ) : (
                    <>
                      <div className="grid gap-2 sm:grid-cols-3">
                        <button
                          type="button"
                          disabled={
                            Boolean(downloadingLabel) ||
                            !verseCounts ||
                            isCurrentBookOffline
                          }
                          onClick={() =>
                            void startDownload(currentBook, [currentBook])
                          }
                          className="flex flex-col items-start gap-1 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-muted/40 disabled:opacity-60"
                        >
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                            {isCurrentBookOffline ? (
                              <Check
                                aria-hidden
                                className="size-3.5 text-primary"
                              />
                            ) : (
                              <CloudArrowDown
                                aria-hidden
                                className="size-3.5 text-primary"
                              />
                            )}
                            {currentBook}
                          </span>
                          <span className="text-[0.7rem] text-muted-foreground">
                            {isCurrentBookOffline
                              ? "Saved offline"
                              : verseCounts
                                ? `${verseCounts[currentBook].length} chapters`
                                : "Current book"}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={
                            Boolean(downloadingLabel) ||
                            !verseCounts ||
                            allGospelsOffline
                          }
                          onClick={() => void startDownload("Gospels", GOSPELS)}
                          className="flex flex-col items-start gap-1 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-muted/40 disabled:opacity-60"
                        >
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                            {allGospelsOffline ? (
                              <Check
                                aria-hidden
                                className="size-3.5 text-primary"
                              />
                            ) : (
                              <CloudArrowDown
                                aria-hidden
                                className="size-3.5 text-primary"
                              />
                            )}
                            Four Gospels
                          </span>
                          <span className="text-[0.7rem] text-muted-foreground">
                            {allGospelsOffline
                              ? "Saved offline"
                              : "Matthew – John (89 ch.)"}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={
                            Boolean(downloadingLabel) ||
                            !verseCounts ||
                            allNtOffline
                          }
                          onClick={() =>
                            void startDownload(
                              "New Testament",
                              testaments[1].books,
                            )
                          }
                          className="flex flex-col items-start gap-1 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-muted/40 disabled:opacity-60"
                        >
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                            {allNtOffline ? (
                              <Check
                                aria-hidden
                                className="size-3.5 text-primary"
                              />
                            ) : (
                              <CloudArrowDown
                                aria-hidden
                                className="size-3.5 text-primary"
                              />
                            )}
                            New Testament
                          </span>
                          <span className="text-[0.7rem] text-muted-foreground">
                            {allNtOffline
                              ? "Saved offline"
                              : "All 27 books (260 ch.)"}
                          </span>
                        </button>
                      </div>

                      {downloadingLabel && progress && (
                        <div className="rounded-xl border border-primary/30 bg-primary/5 p-3">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-foreground">
                              Downloading {downloadingLabel}… ({progress.done}/
                              {progress.total})
                            </span>
                            <button
                              type="button"
                              onClick={() => abortRef.current?.abort()}
                              className="text-xs font-medium text-muted-foreground hover:text-foreground"
                            >
                              Cancel
                            </button>
                          </div>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full bg-primary transition-all"
                              style={{
                                width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {offlineError && (
                        <p className="text-xs text-destructive">
                          {offlineError}
                        </p>
                      )}

                      {offlineBooks.length > 0 && (
                        <div className="space-y-2 border-t border-border/70 pt-3">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                              Saved Books ({offlineBooks.length})
                            </h4>
                            <button
                              type="button"
                              onClick={() => void handleClearOffline()}
                              className="text-xs font-medium text-destructive hover:underline"
                            >
                              Clear all
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {offlineBooks.map((book) => (
                              <span
                                key={book}
                                className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium"
                              >
                                {book}
                                <button
                                  type="button"
                                  onClick={() => void handleRemoveOffline(book)}
                                  aria-label={`Remove ${book} from offline cache`}
                                  className="text-muted-foreground hover:text-destructive"
                                >
                                  <X aria-hidden className="size-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </section>
              </div>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

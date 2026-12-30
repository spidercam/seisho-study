"use client";

import {
  Check,
  CloudArrowDown,
  DownloadSimple,
  UploadSimple,
  X,
} from "@phosphor-icons/react/ssr";
import type * as React from "react";
import { useEffect, useRef, useState } from "react";
import { triggerTextDownload } from "@/components/study-library-shared";
import { type BookName, testaments } from "@/lib/chapter";
import {
  clearAllOfflineDownloads,
  downloadBooksOffline,
  isOfflineCacheSupported,
  type OfflineProgress,
  readOfflineBooks,
  removeBookOffline,
} from "@/lib/offline";
import { cn } from "@/lib/utils";

const GOSPELS: readonly BookName[] = ["Matthew", "Mark", "Luke", "John"];

export function StudyLibraryOfflineTab({
  currentBook,
  verseCounts,
  onExportBackup,
  onImportBackup,
}: {
  currentBook: BookName;
  verseCounts: Record<BookName, number[]> | null;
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
}) {
  const [offlineBooks, setOfflineBooks] = useState<BookName[]>(() =>
    readOfflineBooks(),
  );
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
    return () => {
      abortRef.current?.abort();
    };
  }, []);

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

  return (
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
            Export your bookmarks, personal notes, highlights, saved known
            words, vocabulary (with flashcard progress), and reading plans as a
            JSON file to transfer or back up across devices.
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

          <fieldset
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
          </fieldset>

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
      <section aria-labelledby="offline-books-heading" className="space-y-3">
        <div>
          <h3
            id="offline-books-heading"
            className="text-xs font-semibold tracking-wide text-foreground uppercase"
          >
            Offline Books ({offlineBooks.length})
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Download books to a pinned offline cache (chapters, dictionary
            glosses, BSB, and Meiji NT editions) so they remain available even
            without a connection.
          </p>
        </div>

        {!cacheSupported ? (
          <p className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            Offline cache storage is not available in this browser context.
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
                onClick={() => void startDownload(currentBook, [currentBook])}
                className="flex flex-col items-start gap-1 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-muted/40 disabled:opacity-60"
              >
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  {isCurrentBookOffline ? (
                    <Check aria-hidden className="size-3.5 text-primary" />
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
                  Boolean(downloadingLabel) || !verseCounts || allGospelsOffline
                }
                onClick={() => void startDownload("Gospels", GOSPELS)}
                className="flex flex-col items-start gap-1 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-muted/40 disabled:opacity-60"
              >
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  {allGospelsOffline ? (
                    <Check aria-hidden className="size-3.5 text-primary" />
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
                  Boolean(downloadingLabel) || !verseCounts || allNtOffline
                }
                onClick={() =>
                  void startDownload("New Testament", testaments[1].books)
                }
                className="flex flex-col items-start gap-1 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-muted/40 disabled:opacity-60"
              >
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  {allNtOffline ? (
                    <Check aria-hidden className="size-3.5 text-primary" />
                  ) : (
                    <CloudArrowDown
                      aria-hidden
                      className="size-3.5 text-primary"
                    />
                  )}
                  New Testament
                </span>
                <span className="text-[0.7rem] text-muted-foreground">
                  {allNtOffline ? "Saved offline" : "All 27 books (260 ch.)"}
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
              <p className="text-xs text-destructive">{offlineError}</p>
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
  );
}

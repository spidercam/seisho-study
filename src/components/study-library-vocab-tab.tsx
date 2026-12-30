"use client";

import {
  BookBookmark,
  DownloadSimple,
  Stack,
  Trash,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  filterLibrary,
  LibraryFilter,
  LibraryList,
  triggerTextDownload,
} from "@/components/study-library-shared";
import { VocabFlashcards } from "@/components/vocab-flashcards";
import type { SavedWord } from "@/hooks/use-study-library";
import {
  type BookName,
  chapterHref,
  type Edition,
  verseHash,
} from "@/lib/chapter";
import { isCardDue, type SrsRating } from "@/lib/flashcards";
import {
  formatVocabularyAnkiTsv,
  formatVocabularyCsv,
} from "@/lib/study-export";

export function StudyLibraryVocabTab({
  savedWords,
  verseCounts,
  currentBook,
  currentChapter,
  linkEdition,
  flashcardsMode,
  onSetFlashcardsMode,
  onRemoveWord,
  onReviewWord,
  onSelectVerse,
  onClose,
}: {
  savedWords: SavedWord[];
  verseCounts: Record<BookName, number[]> | null;
  currentBook: BookName;
  currentChapter: number;
  linkEdition?: Edition["id"];
  flashcardsMode: boolean;
  onSetFlashcardsMode: (active: boolean) => void;
  onRemoveWord: (key: string) => void;
  onReviewWord: (key: string, rating: SrsRating) => void;
  onSelectVerse: (verse: number) => void;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState("");
  const filteredWords = useMemo(
    () => filterLibrary(savedWords, filter, verseCounts),
    [savedWords, filter, verseCounts],
  );
  const dueCount = useMemo(
    () => savedWords.filter((word) => isCardDue(word.srs)).length,
    [savedWords],
  );

  if (flashcardsMode) {
    return (
      <VocabFlashcards
        words={savedWords}
        currentBook={currentBook}
        currentChapter={currentChapter}
        linkEdition={linkEdition}
        onReview={onReviewWord}
        onSelectVerse={onSelectVerse}
        onCloseDialog={onClose}
        onExitReview={() => onSetFlashcardsMode(false)}
      />
    );
  }

  return (
    <div className="space-y-3">
      {savedWords.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <LibraryFilter
            value={filter}
            onChange={setFilter}
            label="Filter saved vocabulary"
            placeholder="Filter saved words…"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSetFlashcardsMode(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Stack aria-hidden className="size-3.5" />
              <span>Flashcards{dueCount > 0 ? ` (${dueCount} due)` : ""}</span>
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
            <span className="font-medium text-foreground">Save</span> to build
            your classical Japanese wordbook and review with flashcards.
          </p>
        </div>
      ) : filteredWords.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No saved words match &ldquo;{filter}&rdquo;.
        </p>
      ) : (
        <LibraryList
          key={filter}
          items={filteredWords}
          label="Vocabulary"
          className="space-y-2"
        >
          {(word) => {
            const isSameChapter =
              word.book === currentBook && word.chapter === currentChapter;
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
                      {word.reading && word.reading !== word.lemma && (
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
                        chapterHref(word.book, word.chapter, linkEdition) +
                        verseHash(word.verse)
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
  );
}

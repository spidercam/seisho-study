"use client";

import {
  ArrowCounterClockwise,
  ArrowLeft,
  CheckCircle,
  Eye,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { SavedWord } from "@/hooks/use-study-library";
import { loadMeijiEdition } from "@/lib/assets";
import {
  type BookName,
  bookSlug,
  type CompactVerse,
  chapterHref,
  type Edition,
  testamentFor,
  testaments,
  verseHash,
} from "@/lib/chapter";
import { isCardDue, previewIntervals, type SrsRating } from "@/lib/flashcards";
import { wordContext } from "@/lib/reading-tools";
import { withBasePath } from "@/lib/site";
import { cn } from "@/lib/utils";

async function recoverContext(word: SavedWord) {
  const response = await fetch(
    withBasePath(`/data/context/${bookSlug(word.book)}/${word.chapter}.json`),
  );
  if (!response.ok) return;
  const verses: CompactVerse[] = await response.json();
  const context = wordContext(
    verses.find((v) => v.n === word.verse),
    word.key,
  );
  if (context || testamentFor(word.book) === testaments[0]) return context;
  const meiji = await loadMeijiEdition(word.book, word.chapter);
  return wordContext(
    meiji.paragraphs.flat().find((v) => v.n === word.verse),
    word.key,
  );
}

const RATING_BUTTONS: ReadonlyArray<{
  rating: SrsRating;
  label: string;
  keyHint: string;
  tone: string;
}> = [
  {
    rating: "again",
    label: "Again",
    keyHint: "1",
    tone: "border-destructive/35 bg-destructive/10 text-destructive hover:bg-destructive/15",
  },
  {
    rating: "hard",
    label: "Hard",
    keyHint: "2",
    tone: "border-border bg-card text-foreground hover:bg-muted",
  },
  {
    rating: "good",
    label: "Good",
    keyHint: "3",
    tone: "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15",
  },
  {
    rating: "easy",
    label: "Easy",
    keyHint: "4",
    tone: "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15",
  },
];

export function VocabFlashcards({
  words,
  currentBook,
  currentChapter,
  linkEdition,
  onReview,
  onSelectVerse,
  onCloseDialog,
  onExitReview,
}: {
  words: SavedWord[];
  currentBook: BookName;
  currentChapter: number;
  linkEdition?: Edition["id"];
  onReview: (key: string, rating: SrsRating) => void;
  onSelectVerse: (verse: number) => void;
  onCloseDialog: () => void;
  onExitReview: () => void;
}) {
  const [cloze, setCloze] = useState(false);
  const [practiceAll, setPracticeAll] = useState(false);
  const [queue, setQueue] = useState<string[]>(() => {
    const now = Date.now();
    const due = words.filter((w) => isCardDue(w.srs, now));
    return due.map((w) => w.key);
  });
  const [revealed, setRevealed] = useState(false);
  const [showReadingHint, setShowReadingHint] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);

  const wordMap = useMemo(
    () => new Map(words.map((word) => [word.key, word])),
    [words],
  );

  // Drop deleted words from the queue
  const activeQueue = useMemo(
    () => queue.filter((key) => wordMap.has(key)),
    [queue, wordMap],
  );

  const currentKey = activeQueue[0];
  const currentWord = currentKey ? wordMap.get(currentKey) : undefined;
  const [recovered, setRecovered] = useState<{
    word: SavedWord;
    context: SavedWord["context"];
  }>();
  useEffect(() => {
    if (!currentWord || currentWord.context) return;
    let active = true;
    recoverContext(currentWord)
      .then((context) => {
        if (active) setRecovered({ word: currentWord, context });
      })
      .catch(() => {
        /* The ordinary card is available offline. */
      });
    return () => {
      active = false;
    };
  }, [currentWord]);
  const context =
    currentWord?.context ??
    (recovered && recovered.word === currentWord
      ? recovered.context
      : undefined);
  const intervals = useMemo(
    () => (currentWord ? previewIntervals(currentWord.srs) : null),
    [currentWord],
  );

  const handleRate = useCallback(
    (rating: SrsRating) => {
      if (!currentWord) return;
      onReview(currentWord.key, rating);
      setRevealed(false);
      setShowReadingHint(false);
      setReviewedCount((count) => count + 1);
      setQueue((prev) => {
        const rest = prev.slice(1);
        return rating === "again" ? [...rest, currentWord.key] : rest;
      });
    },
    [currentWord, onReview],
  );

  const startPracticeAll = () => {
    setPracticeAll(true);
    setQueue(words.map((w) => w.key));
    setRevealed(false);
    setShowReadingHint(false);
    setReviewedCount(0);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA")
      ) {
        return;
      }
      if (!currentWord) return;
      if (
        (event.key === " " || event.key === "Enter") &&
        target?.closest("a,button")
      )
        return;

      if (!revealed && (event.key === " " || event.key === "Enter")) {
        event.preventDefault();
        setRevealed(true);
      } else if (revealed) {
        if (event.key === "1") {
          event.preventDefault();
          handleRate("again");
        } else if (event.key === "2") {
          event.preventDefault();
          handleRate("hard");
        } else if (event.key === "3") {
          event.preventDefault();
          handleRate("good");
        } else if (event.key === "4") {
          event.preventDefault();
          handleRate("easy");
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentWord, handleRate, revealed]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExitReview}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
        >
          <ArrowLeft aria-hidden className="size-3.5" />
          Back to word list
        </button>
        <div className="text-xs text-muted-foreground tabular-nums">
          {activeQueue.length > 0 ? (
            <span>
              {activeQueue.length} remaining · {reviewedCount} reviewed
            </span>
          ) : (
            <span>{reviewedCount} reviewed</span>
          )}
        </div>
      </div>

      {!currentWord ? (
        <div className="rounded-2xl border border-border bg-card/70 px-6 py-10 text-center">
          <CheckCircle
            aria-hidden
            className="mx-auto mb-3 size-8 text-primary"
          />
          <h3 className="font-en-serif text-base font-semibold text-foreground">
            {reviewedCount > 0 ? "Review session complete!" : "All caught up!"}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {practiceAll
              ? `You reviewed all ${words.length} saved words.`
              : "No vocabulary cards are due right now. Cards will return automatically as their spaced-repetition intervals expire."}
          </p>
          {words.length > 0 && (
            <button
              type="button"
              onClick={startPracticeAll}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3.5 py-2 text-xs font-medium text-primary hover:bg-primary/15"
            >
              <ArrowCounterClockwise aria-hidden className="size-3.5" />
              Practice all {words.length}{" "}
              {words.length === 1 ? "word" : "words"}
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="rounded bg-muted px-2 py-0.5 text-[0.68rem] font-medium">
              {currentWord.pos || "Vocabulary"}
            </span>
            <Link
              href={
                chapterHref(
                  currentWord.book,
                  currentWord.chapter,
                  currentWord.edition ?? linkEdition,
                ) + verseHash(currentWord.verse)
              }
              prefetch={false}
              onNavigate={(event) => {
                onCloseDialog();
                if (
                  currentWord.book === currentBook &&
                  currentWord.chapter === currentChapter &&
                  (!currentWord.edition ||
                    currentWord.edition === (linkEdition ?? "taisho"))
                ) {
                  event.preventDefault();
                  onSelectVerse(currentWord.verse);
                }
              }}
              className="font-medium text-primary hover:underline"
            >
              {currentWord.book} {currentWord.chapter}:{currentWord.verse}
            </Link>
          </div>

          <div className="py-8 text-center">
            {context && (
              <>
                <button
                  type="button"
                  className="study-chip mb-4"
                  aria-pressed={cloze}
                  onClick={() => setCloze(!cloze)}
                >
                  Fill in the blank
                </button>
                {cloze && (
                  <p
                    lang="ja"
                    className="mb-3 font-serif text-xl leading-relaxed"
                  >
                    {revealed ? context.sentence : context.prompt}
                  </p>
                )}
              </>
            )}
            {(!context || !cloze || revealed) && (
              <p
                lang="ja"
                className="font-serif text-4xl font-medium tracking-wide text-foreground"
              >
                {currentWord.lemma}
              </p>
            )}
            {currentWord.reading &&
              currentWord.reading !== currentWord.lemma &&
              (revealed || showReadingHint ? (
                <p
                  lang="ja"
                  className="mt-2 font-serif text-lg text-muted-foreground"
                >
                  {currentWord.reading}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowReadingHint(true)}
                  className="mt-3 inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <Eye aria-hidden className="size-3" />
                  Show reading
                </button>
              ))}
          </div>

          {!revealed ? (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Show Answer
            </button>
          ) : (
            <div className="space-y-4 border-t border-border/70 pt-4">
              <div className="space-y-1.5 text-center">
                <p className="text-sm font-medium leading-relaxed text-foreground">
                  {currentWord.senses.join("; ")}
                </p>
                {currentWord.note && (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {currentWord.note}
                  </p>
                )}
              </div>

              {intervals && (
                <div className="grid grid-cols-4 gap-2">
                  {RATING_BUTTONS.map(({ rating, label, keyHint, tone }) => (
                    <button
                      key={rating}
                      type="button"
                      onClick={() => handleRate(rating)}
                      className={cn(
                        "flex flex-col items-center gap-0.5 rounded-xl border px-2 py-2 text-xs font-medium transition-colors",
                        tone,
                      )}
                    >
                      <span>{label}</span>
                      <span className="text-[0.65rem] opacity-75">
                        {intervals[rating]} · [{keyHint}]
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import { ArrowRight, BookOpen } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import japaneseNames from "@/data/japanese-book-names.json";
import {
  type RecentPassage,
  readRecentPassages,
} from "@/hooks/use-reading-history";
import {
  type ReadingPlanId,
  readActivePlanId,
  readCompletedChapters,
  readSavedWords,
} from "@/hooks/use-study-library";
import { type BookName, chapterPath, verseHash } from "@/lib/chapter";
import { isCardDue } from "@/lib/flashcards";
import { computePlanProgress, getReadingPlan } from "@/lib/reading-plans";
export function HomeContinueReading({
  verseCounts,
}: {
  verseCounts: Record<BookName, number[]>;
}) {
  const [due, setDue] = useState(0);
  const [recent, setRecent] = useState<RecentPassage[]>([]);
  const [completedChapters, setCompletedChapters] = useState<string[]>([]);
  const [activePlanId, setActivePlanId] = useState<ReadingPlanId>("john");

  useEffect(() => {
    setRecent(readRecentPassages());
    const refresh = () =>
      setDue(readSavedWords().filter((w) => isCardDue(w.srs)).length);
    refresh();
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 60000);
    setCompletedChapters(readCompletedChapters());
    setActivePlanId(readActivePlanId());
    return () => {
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, []);

  const planSummary = useMemo(() => {
    if (completedChapters.length === 0) return null;
    const plan = getReadingPlan(activePlanId);
    const progress = computePlanProgress(
      plan,
      new Set(completedChapters),
      verseCounts,
    );
    return { plan, progress };
  }, [activePlanId, completedChapters, verseCounts]);

  if (recent.length === 0 && !planSummary && !due) {
    return null;
  }

  const latest = recent[0];
  const others = recent.slice(1, 4);

  return (
    <section
      aria-label="Continue reading"
      className="mx-auto mt-8 max-w-xl space-y-2.5"
    >
      {due > 0 && (
        <Link
          href={
            (latest ? chapterPath(latest.book, latest.chapter) : "/1/") +
            "#review"
          }
          className="flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-sm font-medium text-primary"
        >
          Review vocabulary · {due} due <ArrowRight aria-hidden />
        </Link>
      )}
      {latest && (
        <Link
          href={
            chapterPath(latest.book, latest.chapter) + verseHash(latest.verse)
          }
          className="group flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-card/85 px-4 py-3 shadow-xs transition-colors hover:border-primary/60 hover:bg-primary/5"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <BookOpen aria-hidden className="size-4" />
            </span>
            <div className="min-w-0 text-left">
              <span className="block text-[0.65rem] font-semibold tracking-wider text-primary uppercase">
                Continue Reading
              </span>
              <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                <span className="font-en-serif text-base font-semibold text-foreground">
                  {latest.book} {latest.chapter}:{latest.verse}
                </span>
                <span
                  lang="ja"
                  className="font-serif text-xs text-muted-foreground"
                >
                  {japaneseNames[latest.book]}
                </span>
              </span>
            </div>
          </div>
          <ArrowRight
            aria-hidden
            className="size-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
          />
        </Link>
      )}

      {others.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
          <span className="text-[0.7rem] text-muted-foreground">Recent:</span>
          {others.map((item) => (
            <Link
              key={`${item.book}-${item.chapter}`}
              href={
                chapterPath(item.book, item.chapter) + verseHash(item.verse)
              }
              className="rounded-full border border-border/70 bg-card/60 px-2.5 py-0.5 text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
            >
              {item.book} {item.chapter}:{item.verse}
            </Link>
          ))}
        </div>
      )}

      {planSummary && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-card/60 px-3.5 py-2.5 text-xs">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-foreground">
                {planSummary.plan.name}
              </span>
              <span className="text-muted-foreground tabular-nums">
                {planSummary.progress.completed}/{planSummary.progress.total}{" "}
                chapters ({planSummary.progress.percent}%)
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${planSummary.progress.percent}%` }}
              />
            </div>
          </div>
          {planSummary.progress.nextChapter && (
            <Link
              href={chapterPath(
                planSummary.progress.nextChapter.book,
                planSummary.progress.nextChapter.chapter,
              )}
              className="shrink-0 font-medium text-primary hover:underline"
            >
              Next: {planSummary.progress.nextChapter.book}{" "}
              {planSummary.progress.nextChapter.chapter} →
            </Link>
          )}
        </div>
      )}
    </section>
  );
}

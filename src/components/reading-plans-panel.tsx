"use client";

import { ArrowRight, Check } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useMemo } from "react";
import { type BookName, chapterHref, type Edition } from "@/lib/chapter";
import {
  chapterKey,
  computePlanProgress,
  getPlanChapters,
  getReadingPlan,
  READING_PLANS,
  type ReadingPlanId,
} from "@/lib/reading-plans";
import { cn } from "@/lib/utils";

const TOTAL_BIBLE_CHAPTERS = 1189;

export function ReadingPlansPanel({
  completedChapters,
  activePlanId,
  verseCounts,
  linkEdition,
  onSelectPlan,
  onToggleChapter,
  onCloseDialog,
}: {
  completedChapters: string[];
  activePlanId: ReadingPlanId;
  verseCounts: Record<BookName, number[]> | null;
  linkEdition?: Edition["id"];
  onSelectPlan: (id: ReadingPlanId) => void;
  onToggleChapter: (book: BookName, chapter: number) => void;
  onCloseDialog: () => void;
}) {
  const completedSet = useMemo(
    () => new Set(completedChapters),
    [completedChapters],
  );
  const activePlan = getReadingPlan(activePlanId);

  const activeProgress = useMemo(() => {
    if (!verseCounts) return null;
    return computePlanProgress(activePlan, completedSet, verseCounts);
  }, [activePlan, completedSet, verseCounts]);

  const upcomingChapters = useMemo(() => {
    if (!verseCounts) return [];
    const all = getPlanChapters(activePlan, verseCounts);
    const firstUnreadIdx = all.findIndex(
      (ref) => !completedSet.has(chapterKey(ref.book, ref.chapter)),
    );
    if (firstUnreadIdx === -1) return all.slice(0, 12);
    const start = Math.max(0, firstUnreadIdx - 2);
    return all.slice(start, start + 14);
  }, [activePlan, completedSet, verseCounts]);

  const overallPercent = Math.round(
    (completedChapters.length / TOTAL_BIBLE_CHAPTERS) * 100,
  );

  return (
    <div className="space-y-4">
      {/* Overall Bible progress */}
      <div className="rounded-xl border border-border/70 bg-card/70 px-3.5 py-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-foreground">
            Overall Bible Progress
          </span>
          <span className="text-muted-foreground tabular-nums">
            {completedChapters.length} / {TOTAL_BIBLE_CHAPTERS} chapters (
            {overallPercent}%)
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full bg-primary transition-all"
            style={{ width: `${overallPercent}%` }}
          />
        </div>
      </div>

      {/* Plan selector */}
      <fieldset
        aria-label="Reading plans"
        className="grid gap-2 sm:grid-cols-2"
      >
        {READING_PLANS.map((plan) => {
          const selected = plan.id === activePlanId;
          const progress = verseCounts
            ? computePlanProgress(plan, completedSet, verseCounts)
            : null;
          return (
            <label
              key={plan.id}
              className={cn(
                "flex cursor-pointer flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                selected
                  ? "border-primary/50 bg-primary/8"
                  : "border-border bg-card hover:border-primary/35 hover:bg-muted/40",
              )}
            >
              <input
                type="radio"
                name="reading-plan"
                checked={selected}
                onChange={() => onSelectPlan(plan.id)}
                className="sr-only"
              />
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  {plan.name}
                </span>
                {progress && (
                  <span className="text-[0.7rem] font-medium text-primary tabular-nums">
                    {progress.percent}%
                  </span>
                )}
              </div>
              <span className="text-[0.7rem] text-muted-foreground">
                {plan.description}
              </span>
            </label>
          );
        })}
      </fieldset>

      {/* Active plan progress + next chapter */}
      {activeProgress && (
        <div className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {activePlan.name}
              </h3>
              <p className="text-xs text-muted-foreground tabular-nums">
                {activeProgress.completed} of {activeProgress.total} chapters
                completed ({activeProgress.percent}%)
              </p>
            </div>
            {activeProgress.nextChapter && (
              <Link
                href={chapterHref(
                  activeProgress.nextChapter.book,
                  activeProgress.nextChapter.chapter,
                  linkEdition,
                )}
                prefetch={false}
                onNavigate={() => onCloseDialog()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
              >
                <span>
                  Next: {activeProgress.nextChapter.book}{" "}
                  {activeProgress.nextChapter.chapter}
                </span>
                <ArrowRight aria-hidden className="size-3.5" />
              </Link>
            )}
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-background/80">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${activeProgress.percent}%` }}
            />
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {upcomingChapters.map((ref) => {
              const key = chapterKey(ref.book, ref.chapter);
              const done = completedSet.has(key);
              return (
                <div
                  key={key}
                  className={cn(
                    "inline-flex items-center overflow-hidden rounded-lg border text-xs",
                    done
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border bg-card text-foreground",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onToggleChapter(ref.book, ref.chapter)}
                    aria-pressed={done}
                    aria-label={
                      done
                        ? `Mark ${ref.book} ${ref.chapter} unread`
                        : `Mark ${ref.book} ${ref.chapter} read`
                    }
                    className="flex size-7 items-center justify-center border-r border-border/60 hover:bg-muted/60"
                  >
                    <Check
                      aria-hidden
                      className={cn("size-3", !done && "opacity-25")}
                    />
                  </button>
                  <Link
                    href={chapterHref(ref.book, ref.chapter, linkEdition)}
                    prefetch={false}
                    onNavigate={() => onCloseDialog()}
                    className="px-2 py-1 font-medium hover:underline"
                  >
                    {ref.book} {ref.chapter}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

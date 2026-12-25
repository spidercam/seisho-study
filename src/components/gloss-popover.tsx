"use client";

import {
  ArrowClockwise,
  ArrowSquareOut,
  BookmarkSimple,
  MagnifyingGlass,
} from "@phosphor-icons/react/ssr";
import { useEffect, useRef } from "react";
import type { ScriptureFace } from "@/components/font-size";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import type { Gloss } from "@/lib/chapter";
import { cn } from "@/lib/utils";

const sourceLabel = {
  jmdict: "JMdict",
  jmnedict: "JMnedict",
  note: "Study note",
} as const;

export type ActiveGloss = {
  anchor: HTMLElement;
  glossKey: string;
  ruby?: string;
  verse?: number;
};

export function GlossPopover({
  active,
  gloss,
  loading,
  error,
  fontFace,
  verticalMode,
  isSaved,
  known,
  onKnown,
  onToggleSave,
  onFindOccurrences,
  onRetry,
  onClose,
}: {
  active: ActiveGloss | null;
  gloss?: Gloss;
  loading: boolean;
  error: boolean;
  fontFace: ScriptureFace;
  verticalMode?: boolean;
  isSaved?: boolean;
  known?: boolean;
  onKnown?: () => void;
  onToggleSave?: () => void;
  onFindOccurrences?: (term: string) => void;
  onRetry: () => void;
  onClose: () => void;
}) {
  const lastAnchorRef = useRef<HTMLElement | null>(null);
  if (active?.anchor) {
    lastAnchorRef.current = active.anchor;
  }

  // Mirror Base UI's data-popup-open attribute on the delegated trigger element
  // so active word styling stays identical without mounting 500+ PopoverTriggers.
  useEffect(() => {
    const el = active?.anchor;
    if (!el) return;
    el.setAttribute("data-popup-open", "");
    el.setAttribute("aria-expanded", "true");
    return () => {
      el.removeAttribute("data-popup-open");
      el.removeAttribute("aria-expanded");
    };
  }, [active]);

  return (
    <Popover
      open={Boolean(active)}
      onOpenChange={(open, eventDetails) => {
        if (open) return;
        // Let delegated click on a gloss token handle toggling or switching tokens
        // cleanly without closing on pointerdown and reopening on click.
        if (eventDetails.reason === "outside-press") {
          const target = eventDetails.event?.target;
          if (
            target instanceof Element &&
            target.closest(".gloss-token[data-g]")
          ) {
            return;
          }
        }
        onClose();
      }}
    >
      <PopoverContent
        anchor={active?.anchor}
        finalFocus={(closeType) =>
          closeType === "keyboard" ? lastAnchorRef.current : false
        }
        className="max-h-[min(70dvh,var(--available-height))] w-[min(23rem,calc(100vw-1.5rem))] gap-3.5 overflow-y-auto p-4 shadow-lg"
        side={
          verticalMode &&
          typeof window !== "undefined" &&
          window.innerWidth >= 640
            ? "left"
            : "bottom"
        }
        align="start"
        sideOffset={verticalMode ? 12 : 8}
      >
        {gloss ? (
          <GlossCard
            gloss={gloss}
            ruby={active?.ruby}
            fontFace={fontFace}
            isSaved={isSaved}
            known={known}
            onKnown={onKnown}
            onToggleSave={onToggleSave}
            onFindOccurrences={onFindOccurrences}
          />
        ) : error ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Could not load dictionary entry.
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
            >
              <ArrowClockwise className="size-3" aria-hidden />
              Retry
            </button>
          </div>
        ) : loading ? (
          <>
            <span role="status" className="sr-only">
              Loading gloss…
            </span>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                <Skeleton className="h-5 w-12" />
                <Skeleton className="h-5 w-16" />
                <Skeleton className="ml-auto h-[1.375rem] w-16" />
              </div>
              <div className="flex items-center gap-2.5 pt-0.5 text-2xl leading-tight">
                <Skeleton className="h-lh w-14" />
                <Skeleton className="h-4 w-16" />
              </div>
            </div>
            <div className="flex h-lh items-center text-sm leading-relaxed">
              <Skeleton className="h-3.5 w-2/3" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
              <Skeleton className="h-[1.625rem] w-31" />
              <Skeleton className="h-4 w-38" />
            </div>
          </>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

function GlossCard({
  gloss,
  ruby,
  fontFace,
  isSaved,
  known,
  onKnown,
  onToggleSave,
  onFindOccurrences,
}: {
  gloss: Gloss;
  ruby?: string;
  fontFace: ScriptureFace;
  isSaved?: boolean;
  known?: boolean;
  onKnown?: () => void;
  onToggleSave?: () => void;
  onFindOccurrences?: (term: string) => void;
}) {
  const japaneseFont = fontFace === "sans" ? "scripture-sans" : "font-serif";
  const query = encodeURIComponent(gloss.jisho);
  const isNote = gloss.source === "note";

  return (
    <>
      <PopoverHeader className="gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[0.7rem] font-medium text-muted-foreground">
              {gloss.pos}
            </span>
            <span
              className={cn(
                "rounded-md px-1.5 py-0.5 text-[0.7rem] font-medium",
                isNote
                  ? "bg-note-surface text-note"
                  : "bg-secondary text-secondary-foreground",
              )}
            >
              {sourceLabel[gloss.source]}
              {isNote ? <span lang="ja"> · 文語の注</span> : null}
            </span>
          </div>
          {onToggleSave && (
            <button
              type="button"
              onClick={onToggleSave}
              aria-pressed={Boolean(isSaved)}
              aria-label={
                isSaved
                  ? `Remove ${gloss.lemma} from saved vocabulary`
                  : `Save ${gloss.lemma} to vocabulary`
              }
              title={isSaved ? "Saved in vocabulary" : "Save to vocabulary"}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[0.7rem] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                isSaved
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <BookmarkSimple
                aria-hidden
                weight={isSaved ? "fill" : "regular"}
                className="size-3"
              />
              {isSaved ? "Saved" : "Save"}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
          <PopoverTitle
            className={cn(japaneseFont, "text-2xl leading-tight font-medium")}
            lang="ja"
          >
            {gloss.lemma}
          </PopoverTitle>
          {gloss.reading && gloss.reading !== gloss.lemma ? (
            <PopoverDescription
              className={cn(japaneseFont, "text-base text-foreground/75")}
              lang="ja"
            >
              {gloss.reading}
            </PopoverDescription>
          ) : null}
          {onKnown && (
            <button
              type="button"
              className="ml-auto shrink-0 rounded-md border px-2 py-0.5 text-[0.7rem] font-medium text-primary hover:bg-muted"
              aria-pressed={known}
              onClick={onKnown}
            >
              {known ? "Known · Undo" : "Mark as known"}
            </button>
          )}
        </div>

        {ruby && ruby !== gloss.reading ? (
          <p className="text-xs text-muted-foreground">
            Reading here:{" "}
            <span className={cn(japaneseFont, "text-foreground/85")} lang="ja">
              {ruby}
            </span>
          </p>
        ) : null}
      </PopoverHeader>

      {gloss.senses.length > 1 ? (
        <ol className="list-decimal space-y-1 pl-4 text-sm leading-relaxed text-foreground/95 marker:text-muted-foreground">
          {gloss.senses.map((sense) => (
            <li key={sense}>{sense}</li>
          ))}
        </ol>
      ) : (
        <p className="text-sm leading-relaxed text-foreground/95">
          {gloss.senses[0]}
        </p>
      )}

      {gloss.note ? (
        <p className="rounded-md border border-border/70 bg-muted/55 px-2.5 py-2 text-xs leading-relaxed text-muted-foreground">
          {gloss.note}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
        {onFindOccurrences && (
          <button
            type="button"
            onClick={() => onFindOccurrences(gloss.lemma)}
            aria-label={`Find all occurrences of ${gloss.lemma}`}
            className="inline-flex min-w-31 items-center justify-center gap-1.5 rounded-md border border-primary/35 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <MagnifyingGlass className="size-3" aria-hidden />
            <span>Concordance</span>
          </button>
        )}
        <a
          className="inline-flex min-w-38 items-center justify-end gap-1.5 text-xs font-medium text-primary underline-offset-4 hover:underline"
          href={`https://jisho.org/search/${query}`}
          target="_blank"
          rel="noreferrer"
        >
          <span>Open &ldquo;{gloss.jisho}&rdquo; on Jisho</span>
          <ArrowSquareOut className="size-3" aria-hidden />
        </a>
      </div>
    </>
  );
}

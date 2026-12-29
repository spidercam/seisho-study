"use client";

import { BookOpen, CaretDown } from "@phosphor-icons/react/ssr";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { BookName } from "@/lib/chapter";
import { cn } from "@/lib/utils";

const VerseNavigatorPanel = lazy(() =>
  import("@/components/verse-navigator-panel").then((mod) => ({
    default: mod.VerseNavigatorPanel,
  })),
);

export function HomePassageSelector({
  verseCounts,
}: {
  verseCounts: Record<BookName, number[]>;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable ||
          target.closest('[data-slot="popover-content"][data-open]') ||
          target.closest('[role="dialog"][data-open]'))
      ) {
        return;
      }
      if (event.key === "g") {
        event.preventDefault();
        setMounted(true);
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="mt-3 flex justify-center">
      <button
        ref={triggerRef}
        type="button"
        data-popup-open={open ? "" : undefined}
        aria-expanded={open}
        aria-haspopup="dialog"
        onPointerEnter={() => setMounted(true)}
        onFocus={() => setMounted(true)}
        onClick={() => {
          setMounted(true);
          setOpen((prev) => !prev);
        }}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 py-2 text-sm max-[360px]:text-xs max-[360px]:gap-1 max-[360px]:px-0 font-medium text-primary transition-colors hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-ring data-popup-open:bg-primary/10 sm:px-4"
      >
        <BookOpen aria-hidden className="size-5 shrink-0" />
        <span>Select by book, chapter, or verse</span>
        <CaretDown
          aria-hidden
          className={cn(
            "size-3.5 shrink-0 transition-transform",
            open && "rotate-180",
          )}
        />
        <kbd
          aria-hidden
          className="ml-1 hidden h-6 min-w-6 items-center justify-center rounded-sm border border-border/80 bg-card/80 px-2 pb-0.5 font-mono text-[0.7rem] leading-none text-muted-foreground shadow-[0_1px_0_var(--border)] sm:inline-flex"
        >
          g
        </kbd>
      </button>

      {mounted && (
        <Suspense fallback={null}>
          <VerseNavigatorPanel
            open={open}
            onOpenChange={setOpen}
            anchorRef={triggerRef}
            align="center"
            initialVerseCounts={verseCounts}
          />
        </Suspense>
      )}
    </div>
  );
}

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
    <div className="mt-4 flex justify-center">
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
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground underline decoration-border/80 underline-offset-4 transition-colors hover:text-primary hover:decoration-primary/60 focus-visible:outline-2 focus-visible:outline-ring data-popup-open:text-primary data-popup-open:decoration-primary"
      >
        <BookOpen aria-hidden className="size-4 text-primary/80" />
        <span>Select by book, chapter, or verse</span>
        <CaretDown
          aria-hidden
          className={cn("size-3.5 transition-transform", open && "rotate-180")}
        />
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

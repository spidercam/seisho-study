import { CaretDown, CaretLeft, CaretRight } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { lazy, Suspense, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  type ChapterPageData,
  type ChapterTarget,
  chapterHref,
  type Edition,
} from "@/lib/chapter";
import { cn } from "@/lib/utils";

const ChapterPickerPanel = lazy(() =>
  import("@/components/chapter-picker-panel").then((mod) => ({
    default: mod.ChapterPickerPanel,
  })),
);

export function ChapterPicker({
  book,
  chapter,
  count,
  linkEdition,
  compact = false,
}: {
  book: ChapterPageData["book"];
  chapter: number;
  count: number;
  linkEdition?: Edition["id"];
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        data-popup-open={open ? "" : undefined}
        aria-label={`Choose chapter, currently chapter ${chapter} of ${count}`}
        className="chapter-picker-trigger flex h-11 items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium shadow-xs transition-colors hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring data-popup-open:border-primary"
        onPointerEnter={() => setMounted(true)}
        onFocus={() => setMounted(true)}
        onClick={() => {
          setMounted(true);
          setOpen((prev) => !prev);
        }}
      >
        {compact ? (
          <>
            <span className="max-[639px]:hidden">
              Chapter {chapter} of {count}
            </span>
            <span className="tabular-nums sm:hidden">
              {chapter}/{count}
            </span>
          </>
        ) : (
          <span>
            Chapter {chapter} of {count}
          </span>
        )}
        <CaretDown
          aria-hidden
          className={cn(
            "size-4 text-primary transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {mounted && (
        <Suspense fallback={null}>
          <ChapterPickerPanel
            open={open}
            onOpenChange={setOpen}
            anchorRef={triggerRef}
            book={book}
            chapter={chapter}
            count={count}
            linkEdition={linkEdition}
          />
        </Suspense>
      )}
    </>
  );
}

export function ChapterArrow({
  direction,
  target,
  linkEdition,
}: {
  direction: "previous" | "next";
  target?: ChapterTarget;
  linkEdition?: Edition["id"];
}) {
  const Icon = direction === "previous" ? CaretLeft : CaretRight;
  const label = target
    ? `${direction === "previous" ? "Previous" : "Next"} chapter (${target.book} ${target.chapter})`
    : `No ${direction} chapter`;

  if (!target) {
    return (
      <Button
        variant="ghost"
        size="icon"
        className="size-11 shrink-0 rounded-full border bg-card/50"
        disabled
        aria-label={label}
      >
        <Icon aria-hidden />
      </Button>
    );
  }

  return (
    <Link
      href={chapterHref(target.book, target.chapter, linkEdition)}
      aria-label={label}
      title={`${target.book} ${target.chapter} (${direction === "previous" ? "[" : "]"})`}
      className={cn(
        buttonVariants({ variant: "outline", size: "icon" }),
        "size-11 shrink-0 rounded-full bg-card text-primary hover:border-primary/60 hover:bg-primary hover:text-primary-foreground",
      )}
    >
      <Icon aria-hidden />
    </Link>
  );
}

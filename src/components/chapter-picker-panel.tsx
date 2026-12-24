"use client";

import Link from "next/link";
import type * as React from "react";
import { useRef } from "react";
import {
  isAnchorOutsidePress,
  Popover,
  PopoverContent,
  PopoverTitle,
} from "@/components/ui/popover";
import { type BookName, chapterHref, type Edition } from "@/lib/chapter";

export function ChapterPickerPanel({
  open,
  onOpenChange,
  anchorRef,
  book,
  chapter,
  count,
  linkEdition,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchorRef: React.RefObject<HTMLElement | null>;
  book: BookName;
  chapter: number;
  count: number;
  linkEdition?: Edition["id"];
}) {
  const current = useRef<HTMLButtonElement>(null);

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen, eventDetails) => {
        if (
          !nextOpen &&
          isAnchorOutsidePress(eventDetails, anchorRef.current)
        ) {
          return;
        }
        onOpenChange(nextOpen);
      }}
    >
      <PopoverContent
        anchor={anchorRef}
        initialFocus={() => current.current}
        finalFocus={anchorRef}
        className="max-h-[var(--available-height)] w-[min(20rem,100vw-2rem)] overflow-y-auto overscroll-contain rounded-2xl p-4 shadow-xl"
      >
        <PopoverTitle>{book} chapters</PopoverTitle>
        <div className="grid grid-cols-5 gap-1.5">
          {Array.from({ length: count }, (_, index) => {
            const number = index + 1;
            return number === chapter ? (
              <button
                key={number}
                type="button"
                ref={current}
                aria-current="page"
                aria-label={`Chapter ${number}`}
                className="h-11 rounded-lg bg-primary font-medium text-primary-foreground"
                onClick={() => onOpenChange(false)}
              >
                {number}
              </button>
            ) : (
              <Link
                key={number}
                href={chapterHref(book, number, linkEdition)}
                prefetch={false}
                aria-label={`Chapter ${number}`}
                onNavigate={() => onOpenChange(false)}
                className="grid h-11 place-items-center rounded-lg bg-muted/50 font-medium transition-colors hover:bg-primary/15 hover:text-primary"
              >
                {number}
              </Link>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

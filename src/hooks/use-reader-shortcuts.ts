"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect } from "react";
import { findVerseAnchor } from "@/hooks/use-active-verse";
import { type BookName, chapterHref, type Edition } from "@/lib/chapter";

export function useReaderShortcuts({
  activeVerseRef,
  verseRanges,
  previous,
  next,
  linkEdition,
  navTriggerRef,
  resolvedTheme,
  setTheme,
  hasFurigana,
  hasEditions,
  editionId,
  editionIds,
  jumpToVerse,
  copyActiveVerse,
  toggleEnglish,
  toggleFurigana,
  chooseEdition,
  onClearGloss,
  onOpenSearch,
  onOpenLibrary,
  onOpenShortcuts,
}: {
  activeVerseRef: React.RefObject<number>;
  verseRanges: readonly { start: number; end: number }[];
  previous: { book: BookName; chapter: number } | null | undefined;
  next: { book: BookName; chapter: number } | null | undefined;
  linkEdition: Edition["id"] | undefined;
  navTriggerRef: React.RefObject<HTMLButtonElement | null>;
  resolvedTheme: string | undefined;
  setTheme: (theme: string) => void;
  hasFurigana: boolean;
  hasEditions: boolean;
  editionId: Edition["id"];
  editionIds: readonly Edition["id"][];
  jumpToVerse: (verse: number) => void;
  copyActiveVerse: () => void;
  toggleEnglish: () => void;
  toggleFurigana: () => void;
  chooseEdition: (id: Edition["id"]) => void;
  onClearGloss: () => void;
  onOpenSearch: () => void;
  onOpenLibrary: () => void;
  onOpenShortcuts: () => void;
}) {
  const router = useRouter();

  useLayoutEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.isComposing ||
        (event.target instanceof Element &&
          event.target.closest('[role="menu"]:not([data-ending-style])')) ||
        document.querySelector(
          '[role="menu"][data-open]:not([data-ending-style])',
        )
      )
        return;

      // Cmd/Ctrl+K opens full-text search from anywhere
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        onOpenSearch();
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) {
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

      if (event.key === "j" || event.key === "k") {
        event.preventDefault();
        onClearGloss();
        const current = activeVerseRef.current;
        const currentIndex = verseRanges.findIndex(
          (range) => current >= range.start && current <= range.end,
        );
        const delta = event.key === "j" ? 1 : -1;
        const targetIndex =
          currentIndex === -1
            ? 0
            : Math.max(
                0,
                Math.min(verseRanges.length - 1, currentIndex + delta),
              );
        const targetRange = verseRanges[targetIndex];
        if (targetRange) {
          jumpToVerse(targetRange.start);
          findVerseAnchor(targetRange.start)
            ?.querySelector<HTMLButtonElement>(".ja-verse-mark .verse-mark")
            ?.focus({ preventScroll: true });
        }
      } else if (event.key === "[" && previous) {
        event.preventDefault();
        router.push(chapterHref(previous.book, previous.chapter, linkEdition));
      } else if (event.key === "]" && next) {
        event.preventDefault();
        router.push(chapterHref(next.book, next.chapter, linkEdition));
      } else if (event.key === "/") {
        event.preventDefault();
        onOpenSearch();
      } else if (event.key === "g") {
        event.preventDefault();
        navTriggerRef.current?.click();
      } else if (event.key === "c") {
        event.preventDefault();
        copyActiveVerse();
      } else if (event.key === "v") {
        event.preventDefault();
        onOpenLibrary();
      } else if (event.key === "t") {
        event.preventDefault();
        setTheme(resolvedTheme === "dark" ? "light" : "dark");
      } else if (event.key === "?") {
        event.preventDefault();
        onOpenShortcuts();
      } else if (event.key === "p") {
        event.preventDefault();
        toggleEnglish();
      } else if (hasFurigana && event.key === "f") {
        event.preventDefault();
        toggleFurigana();
      } else if (hasEditions && event.key === "e") {
        event.preventDefault();
        chooseEdition(
          editionIds[(editionIds.indexOf(editionId) + 1) % editionIds.length],
        );
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeVerseRef,
    chooseEdition,
    copyActiveVerse,
    editionId,
    editionIds,
    hasEditions,
    hasFurigana,
    jumpToVerse,
    linkEdition,
    navTriggerRef,
    next,
    onClearGloss,
    onOpenLibrary,
    onOpenSearch,
    onOpenShortcuts,
    previous,
    resolvedTheme,
    router,
    setTheme,
    toggleEnglish,
    toggleFurigana,
    verseRanges,
  ]);
}

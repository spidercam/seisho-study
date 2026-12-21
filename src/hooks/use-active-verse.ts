"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import type { ActiveVerseStore } from "@/components/verse-navigator";
import { type BookName, type Edition, verseHash } from "@/lib/chapter";

export function nearestVerse(): number | undefined {
  if (window.scrollY <= 100) return undefined;
  const anchors = [
    ...document.querySelectorAll<HTMLElement>("[data-verse-anchor]"),
  ];
  if (!anchors.length) return undefined;
  const goal = 112;
  if (anchors[0].getBoundingClientRect().top > goal) return undefined;
  const best = anchors.reduce((closest, el) => {
    const dist = Math.abs(el.getBoundingClientRect().top - goal);
    const closestDist = Math.abs(closest.getBoundingClientRect().top - goal);
    return dist < closestDist ? el : closest;
  });
  const parsed = Number(best.dataset.verseAnchor);
  return Number.isInteger(parsed) ? parsed : undefined;
}

export function findVerseAnchor(verse: number): HTMLElement | null {
  const direct = document.querySelector<HTMLElement>(
    `[data-verse-anchor="${verse}"]`,
  );
  if (direct) return direct;
  const anchors = document.querySelectorAll<HTMLElement>("[data-verse-anchor]");
  for (const el of anchors) {
    const start = Number(el.dataset.verseAnchor);
    const end = Number(el.dataset.verseEnd ?? el.dataset.verseAnchor);
    if (verse >= start && verse <= end) return el;
  }
  return null;
}

export function restoreVerseInstant(verse: number | undefined) {
  if (!verse) return;
  findVerseAnchor(verse)?.scrollIntoView({
    block: "start",
    behavior: "instant",
  });
}

export function useActiveVerse({
  book,
  chapterNumber,
  editionId,
  totalVerses,
}: {
  book: BookName;
  chapterNumber: number;
  editionId: Edition["id"];
  totalVerses: number;
}) {
  const pendingVerseRef = useRef<number | undefined>(undefined);
  const jumpLockUntil = useRef<number>(0);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const activeVerseRef = useRef(1);
  const activeRowRef = useRef<HTMLElement | null>(null);
  const verseListenersRef = useRef(new Set<() => void>());

  // Imperative active-verse store: updates DOM [data-active] + VerseNavigator
  // badge directly so scrolling causes ZERO re-renders of Reader or VerseRow.
  const setActiveVerseImperative = useCallback((nextVerse: number) => {
    if (activeVerseRef.current !== nextVerse) {
      activeVerseRef.current = nextVerse;
      for (const listener of verseListenersRef.current) listener();
    }
    const nextRow = findVerseAnchor(nextVerse);
    if (activeRowRef.current !== nextRow) {
      activeRowRef.current?.removeAttribute("data-active");
      activeRowRef.current
        ?.querySelector(".verse-mark")
        ?.removeAttribute("aria-current");
      nextRow
        ?.querySelector(".verse-mark")
        ?.setAttribute("aria-current", "location");
      nextRow?.setAttribute("data-active", "true");
      activeRowRef.current = nextRow;
    } else if (nextRow && nextRow.getAttribute("data-active") !== "true") {
      nextRow.setAttribute("data-active", "true");
    }
  }, []);

  const activeVerseStore = useMemo<ActiveVerseStore>(
    () => ({
      get: () => activeVerseRef.current,
      subscribe: (listener) => {
        verseListenersRef.current.add(listener);
        return () => {
          verseListenersRef.current.delete(listener);
        };
      },
    }),
    [],
  );

  const jumpToVerse = useCallback(
    (verseNumber: number, updateHash = false) => {
      const clamped = Math.max(1, Math.min(totalVerses, verseNumber));
      if (clamped === 1) {
        window.scrollTo({ top: 0, behavior: "auto" });
      } else {
        const target = findVerseAnchor(clamped);
        if (!target) return;
        target.scrollIntoView({ block: "start", behavior: "auto" });
      }
      setActiveVerseImperative(clamped);
      jumpLockUntil.current = performance.now() + 550;
      if (updateHash) {
        const url = new URL(window.location.href);
        url.hash = verseHash(clamped);
        window.history.replaceState(
          null,
          "",
          url.pathname + url.search + url.hash,
        );
      }
    },
    [setActiveVerseImperative, totalVerses],
  );

  // Keep active row highlighted when edition DOM changes or mounts
  useLayoutEffect(() => {
    setActiveVerseImperative(activeVerseRef.current);
  }, [book, chapterNumber, editionId, setActiveVerseImperative]);

  // Track active verse with IntersectionObserver + rAF progress bar (zero layout thrashing)
  useEffect(() => {
    const anchors = [
      ...document.querySelectorAll<HTMLElement>("[data-verse-anchor]"),
    ];
    if (!anchors.length) return;

    const visibleVerses = new Map<HTMLElement, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          if (entry.isIntersecting) {
            visibleVerses.set(el, Number(el.dataset.verseAnchor));
          } else {
            visibleVerses.delete(el);
          }
        }
        if (performance.now() < jumpLockUntil.current) return;
        if (window.scrollY <= 48) {
          setActiveVerseImperative(1);
          return;
        }
        if (visibleVerses.size > 0) {
          let best = Infinity;
          for (const verseNum of visibleVerses.values()) {
            if (verseNum < best) best = verseNum;
          }
          if (Number.isInteger(best)) setActiveVerseImperative(best);
        }
      },
      { rootMargin: "-14% 0px -72% 0px", threshold: 0 },
    );

    for (const el of anchors) observer.observe(el);

    let maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight,
    );
    const updateMaxScroll = () => {
      maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
    };

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateMaxScroll)
        : null;
    resizeObserver?.observe(document.documentElement);

    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const y = window.scrollY;
      const progress = Math.min(1, Math.max(0, y / maxScroll));
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress})`;
      }
      if (performance.now() < jumpLockUntil.current) return;
      if (y <= 48) {
        setActiveVerseImperative(1);
      } else if (y >= maxScroll - 28) {
        setActiveVerseImperative(totalVerses);
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updateMaxScroll, { passive: true });
    return () => {
      observer.disconnect();
      resizeObserver?.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", updateMaxScroll);
    };
  }, [book, chapterNumber, editionId, setActiveVerseImperative, totalVerses]);

  return {
    pendingVerseRef,
    progressBarRef,
    activeVerseRef,
    activeVerseStore,
    setActiveVerseImperative,
    jumpToVerse,
  };
}

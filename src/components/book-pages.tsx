"use client";

import {
  CaretDown,
  CaretLeft,
  CaretRight,
  CaretUp,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";
import {
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { type ActiveVerseStore, BookLabel } from "@/components/verse-navigator";
import { alignBookSheet, findVerseAnchor } from "@/hooks/use-active-verse";
import {
  type BookName,
  type ChapterTarget,
  chapterHref,
  type Edition,
} from "@/lib/chapter";

export type BookView = {
  store: ActiveVerseStore;
  actions: HTMLElement | null;
  details: HTMLElement | null;
};

type PageVerseRange = { start: number; end: number };

function formatVerseRange(range: PageVerseRange | null | undefined) {
  if (!range) return "";
  return range.start === range.end
    ? `v. ${range.start}`
    : `vv. ${range.start}–${range.end}`;
}

export function BookPages({
  article,
  progress,
  store,
  select,
  clearGloss,
  title,
  chapter,
  edition,
  linkEdition,
  nextChapter,
  children,
}: {
  article: RefObject<HTMLElement | null>;
  progress: RefObject<HTMLElement | null>;
  store: ActiveVerseStore;
  select: (verse: number) => void;
  clearGloss: () => void;
  title: string;
  chapter: number;
  edition: string;
  linkEdition?: Edition["id"];
  nextChapter?: ChapterTarget | null;
  children: ReactNode;
}) {
  // Each invisible snap area occupies one page. The last also fills any
  // unused columns so the final page can settle at its right edge.
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(0);
  const [pageRanges, setPageRanges] = useState<(PageVerseRange | null)[]>([]);

  useLayoutEffect(() => {
    if (progress.current)
      progress.current.style.transform = `scaleX(${(page + 1) / pages})`;
  }, [progress, page, pages]);

  useLayoutEffect(() => {
    const el = article.current;
    const flow = el?.querySelector<HTMLElement>(".book-flow");
    if (!el || !flow) return;
    let current = 0;
    let count = 1;
    let lastWheelTurn = 0;

    const measure = () => {
      const width = el.clientWidth;
      if (!width) return;
      count = Math.max(1, Math.ceil((flow.offsetWidth - 1) / width));
      setPages(count);

      const originRight = el.getBoundingClientRect().right - el.scrollLeft;
      const nextRanges: (PageVerseRange | null)[] = Array.from(
        { length: count },
        () => null,
      );
      for (const row of flow.querySelectorAll<HTMLElement>(
        "[data-verse-anchor]",
      )) {
        const start = Number(row.dataset.verseAnchor);
        const end = Number(row.dataset.verseEnd ?? row.dataset.verseAnchor);
        const rect = row.getBoundingClientRect();
        if (!rect.width && !rect.height) continue;
        const firstPage = Math.max(
          0,
          Math.min(
            count - 1,
            Math.floor((originRight - rect.right + 1) / width),
          ),
        );
        const lastPage = Math.max(
          firstPage,
          Math.min(
            count - 1,
            Math.floor((originRight - rect.left - 1) / width),
          ),
        );
        for (let p = firstPage; p <= lastPage; p++) {
          const existing = nextRanges[p];
          if (!existing) {
            nextRanges[p] = { start, end };
          } else {
            if (start < existing.start) existing.start = start;
            if (end > existing.end) existing.end = end;
          }
        }
      }
      setPageRanges(nextRanges);

      const mark = findVerseAnchor(store.get())?.querySelector(".verse-mark");
      const offset = mark
        ? originRight - mark.getBoundingClientRect().right
        : 0;
      current = Math.min(
        count - 1,
        Math.max(0, Math.floor((offset + 1) / width)),
      );
      setPage(current);
      el.scrollLeft = -current * width;
    };

    const onScroll = () => {
      const next = Math.max(
        0,
        Math.min(count - 1, Math.round(-el.scrollLeft / el.clientWidth)),
      );
      if (next === current) return;
      current = next;
      setPage(next);
      clearGloss();
      const right =
        el.getBoundingClientRect().right -
        el.scrollLeft -
        next * el.clientWidth;
      // A verse jump has already selected its target. Keep that selection
      // instead of resetting it to the first visible verse on the page.
      const activeMark = findVerseAnchor(store.get())
        ?.querySelector(".verse-mark")
        ?.getBoundingClientRect();
      if (
        activeMark &&
        activeMark.right <= right + 1 &&
        activeMark.left >= right - el.clientWidth - 1
      )
        return;
      // The first visible verse may continue from the previous page.
      const first = Array.from(
        flow.querySelectorAll<HTMLElement>("[data-verse-anchor]"),
      ).find((row) => row.getBoundingClientRect().left < right - 1);
      if (first) select(Number(first.dataset.verseAnchor));
    };

    const onKey = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.shiftKey ||
        e.isComposing ||
        !(e.target instanceof HTMLElement) ||
        e.target.closest(
          "input,textarea,select,[contenteditable=true],[role=dialog],[role=menu],[role=slider],[data-slot=popover-content]",
        )
      )
        return;
      if (
        e.key !== "ArrowLeft" &&
        e.key !== "ArrowRight" &&
        e.key !== "PageDown" &&
        e.key !== "PageUp"
      )
        return;
      e.preventDefault();
      const delta = e.key === "ArrowLeft" || e.key === "PageDown" ? 1 : -1;
      const target = Math.max(0, Math.min(count - 1, current + delta));
      if (target !== current) goToPage(el, target);
    };

    // Shift + wheel turns pages without trapping normal vertical scrolling.
    const onWheel = (e: WheelEvent) => {
      if (!e.shiftKey || !e.deltaY) return;
      e.preventDefault();
      const now = performance.now();
      if (now - lastWheelTurn < 220) return;
      lastWheelTurn = now;
      const target = Math.max(
        0,
        Math.min(count - 1, current + (e.deltaY > 0 ? 1 : -1)),
      );
      if (target !== current) goToPage(el, target);
    };

    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(flow);
    resize.observe(el);
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      resize.disconnect();
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
  }, [article, select, store, clearGloss, chapter, title, edition]);

  const currentRangeLabel = formatVerseRange(pageRanges[page]);
  const hasNext = page < pages - 1;
  const hasPrev = page > 0;

  return (
    <div
      className="book-stage"
      data-has-next={hasNext ? "true" : undefined}
      data-has-prev={hasPrev ? "true" : undefined}
    >
      {article.current &&
        createPortal(
          Array.from({ length: pages }, (_, i) => i).map((pageNum) => (
            <span
              className="book-snap"
              aria-hidden="true"
              key={pageNum}
              style={{ right: `${pageNum * 100}%` }}
            />
          )),
          article.current,
        )}

      <button
        type="button"
        aria-label="Next page"
        title="Next page (←)"
        disabled={!hasNext}
        className="book-turn book-turn-next print-hidden"
        onClick={() => goToPage(article.current, page + 1)}
      >
        <CaretLeft aria-hidden />
        <span className="book-turn-label">Next</span>
      </button>

      <div className="book-running-head print-hidden">
        <div className="book-head-left">
          {!hasNext && nextChapter ? (
            <Link
              href={chapterHref(
                nextChapter.book,
                nextChapter.chapter,
                linkEdition,
              )}
              className="book-next-chapter"
              aria-label={`Continue to ${nextChapter.book} ${nextChapter.chapter}`}
            >
              <CaretLeft aria-hidden />
              <span>
                <BookLabel book={nextChapter.book} /> {nextChapter.chapter}
              </span>
            </Link>
          ) : (
            <span lang="ja" className="book-head-title truncate font-serif">
              {title}　{chapter}
            </span>
          )}
        </div>

        <div className="book-head-center">
          <span
            lang="ja"
            className="book-head-mobile-title truncate font-serif max-[359px]:hidden"
          >
            {title}　{chapter}
          </span>
          <div className="book-page-picker">
            <span aria-live="polite">
              Page {page + 1} / {pages}
            </span>
            {pages > 1 && (
              <>
                <CaretDown aria-hidden />
                <select
                  aria-label="Go to page"
                  value={page}
                  onChange={(event) =>
                    goToPage(article.current, Number(event.target.value))
                  }
                >
                  {Array.from({ length: pages }, (_, i) => i).map((pageNum) => {
                    const span = formatVerseRange(pageRanges[pageNum]);
                    return (
                      <option key={pageNum} value={pageNum}>
                        {span
                          ? `Page ${pageNum + 1} (${span})`
                          : `Page ${pageNum + 1}`}
                      </option>
                    );
                  })}
                </select>
              </>
            )}
          </div>
        </div>

        <div className="book-head-right">
          {currentRangeLabel && (
            <span className="book-head-verses">{currentRangeLabel}</span>
          )}
        </div>
      </div>

      <button
        type="button"
        aria-label="Previous page"
        title="Previous page (→)"
        disabled={!hasPrev}
        className="book-turn book-turn-prev print-hidden"
        onClick={() => goToPage(article.current, page - 1)}
      >
        <span className="book-turn-label">Previous</span>
        <CaretRight aria-hidden />
      </button>

      {children}
    </div>
  );
}

function goToPage(el: HTMLElement | null, page: number) {
  if (!el) return;
  alignBookSheet(el);
  const distance = Math.abs(-el.scrollLeft / el.clientWidth - page);
  el.scrollTo({
    left: -page * el.clientWidth,
    behavior:
      distance > 1.1 || matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
  });
}

export function BookVerseControls({
  store,
  book,
  chapter,
  translationSelector,
  ranges,
  jump,
  children,
}: {
  store: ActiveVerseStore;
  book: BookName;
  chapter: number;
  translationSelector: ReactNode;
  ranges: { start: number; end: number }[];
  jump: (verse: number) => void;
  children: React.ReactNode;
}) {
  const n = useSyncExternalStore(store.subscribe, store.get, store.get);
  const index = ranges.findIndex(({ start, end }) => n >= start && n <= end);
  const current = ranges[index];
  return (
    <div className="book-verse-controls">
      <div className="book-reference">
        <span aria-live="polite">
          <BookLabel book={book} /> {chapter}:{current?.start ?? n}
          {current && current.end !== current.start ? `–${current.end}` : ""}
        </span>
        {translationSelector}
      </div>
      <div className="book-verse-actions">
        <button
          type="button"
          aria-label="Previous verse"
          title="Previous verse (k)"
          disabled={index <= 0}
          onClick={() => jump(ranges[index - 1].start)}
        >
          <CaretUp aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Next verse"
          title="Next verse (j)"
          disabled={index < 0 || index === ranges.length - 1}
          onClick={() => jump(ranges[index + 1].start)}
        >
          <CaretDown aria-hidden />
        </button>
        {children}
      </div>
    </div>
  );
}

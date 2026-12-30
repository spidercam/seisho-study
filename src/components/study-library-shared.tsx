"use client";

import { MagnifyingGlass } from "@phosphor-icons/react/ssr";
import type * as React from "react";
import { useRef, useState } from "react";
import japaneseNames from "@/data/japanese-book-names.json";
import type {
  SavedWord,
  VerseBookmark,
  VerseHighlight,
  VerseNote,
} from "@/hooks/use-study-library";
import {
  type BookName,
  normalizeJapaneseSearch,
  parseVerseReference,
} from "@/lib/chapter";

const PAGE_SIZE = 25;

export function triggerTextDownload(
  filename: string,
  content: string,
  mime: string,
) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function filterLibrary<
  T extends VerseBookmark | SavedWord | VerseNote | VerseHighlight,
>(items: T[], query: string, counts: Record<BookName, number[]> | null) {
  const q = normalizeJapaneseSearch(query);
  if (!q) return items;
  const ref = counts && parseVerseReference(query, counts, japaneseNames);
  return items.filter((item) => {
    const { book, chapter, verse } = item;
    if (ref)
      return (
        book === ref.book &&
        chapter === ref.chapter &&
        (ref.verse === undefined || verse === ref.verse)
      );
    const location = `${chapter}:${verse}`;
    const fields = [
      `${book} ${location}`,
      `${japaneseNames[book]} ${location}`,
    ];
    if ("lemma" in item) fields.push(item.lemma, item.reading, ...item.senses);
    if ("text" in item) fields.push(item.text);
    if ("color" in item) fields.push(item.color);
    if ("snippet" in item && item.snippet) fields.push(item.snippet);
    return fields.some((field) => normalizeJapaneseSearch(field).includes(q));
  });
}

export function LibraryList<T>({
  items,
  label,
  className,
  children,
}: {
  items: T[];
  label: string;
  className: string;
  children: (item: T) => React.ReactNode;
}) {
  const [page, setPage] = useState(1);
  const list = useRef<HTMLDivElement>(null);
  const pages = Math.ceil(items.length / PAGE_SIZE);
  // Removing the last item on a page should reveal the preceding page.
  const current = Math.min(page, pages);
  const start = (current - 1) * PAGE_SIZE;

  function goTo(next: number) {
    setPage(next);
    list.current?.scrollIntoView({ block: "start" });
  }

  return (
    <div ref={list}>
      {pages > 1 && (
        <nav
          aria-label={`${label} pagination`}
          className="sticky -top-4 z-10 flex items-center justify-between gap-2 bg-popover py-2 text-xs"
        >
          <button
            type="button"
            disabled={current === 1}
            onClick={() => goTo(current - 1)}
            className="h-8 rounded-lg border border-border px-2 hover:bg-muted disabled:opacity-50"
          >
            Previous
          </button>
          <span role="status" className="text-center tabular-nums">
            <span className="sr-only">{label} </span>
            {start + 1}–{Math.min(start + PAGE_SIZE, items.length)} of{" "}
            {items.length}
          </span>
          <button
            type="button"
            disabled={current === pages}
            onClick={() => goTo(current + 1)}
            className="h-8 rounded-lg border border-border px-2 hover:bg-muted disabled:opacity-50"
          >
            Next
          </button>
        </nav>
      )}
      <ul aria-label={label} className={className}>
        {items.slice(start, start + PAGE_SIZE).map(children)}
      </ul>
    </div>
  );
}

export function LibraryFilter({
  value,
  onChange,
  label,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
}) {
  return (
    <label className="flex h-9 min-w-44 flex-1 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 focus-within:ring-2 focus-within:ring-ring">
      <MagnifyingGlass
        aria-hidden
        className="size-3.5 shrink-0 text-muted-foreground"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="w-full min-w-0 bg-transparent text-xs outline-none"
      />
    </label>
  );
}

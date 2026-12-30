"use client";

import { BookmarkSimple, Trash } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  filterLibrary,
  LibraryFilter,
  LibraryList,
} from "@/components/study-library-shared";
import japaneseNames from "@/data/japanese-book-names.json";
import type { VerseBookmark } from "@/hooks/use-study-library";
import {
  type BookName,
  chapterHref,
  type Edition,
  verseHash,
} from "@/lib/chapter";

export function StudyLibraryBookmarksTab({
  bookmarks,
  verseCounts,
  currentBook,
  currentChapter,
  linkEdition,
  onRemoveBookmark,
  onSelectVerse,
  onClose,
}: {
  bookmarks: VerseBookmark[];
  verseCounts: Record<BookName, number[]> | null;
  currentBook: BookName;
  currentChapter: number;
  linkEdition?: Edition["id"];
  onRemoveBookmark: (book: BookName, chapter: number, verse: number) => void;
  onSelectVerse: (verse: number) => void;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState("");
  const filtered = useMemo(
    () => filterLibrary(bookmarks, filter, verseCounts),
    [bookmarks, filter, verseCounts],
  );

  if (bookmarks.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-muted-foreground">
        <BookmarkSimple
          aria-hidden
          className="mx-auto mb-2.5 size-6 opacity-40"
        />
        <p>No bookmarked verses yet.</p>
        <p className="mt-1 text-xs">
          Hover or focus any verse number and click the bookmark icon to save it
          here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <LibraryFilter
        value={filter}
        onChange={setFilter}
        label="Filter bookmarks"
        placeholder="Filter by book, reference, or Japanese text…"
      />
      {filtered.length === 0 ? (
        <p
          role="status"
          className="py-6 text-center text-sm text-muted-foreground"
        >
          No matching bookmarks.
        </p>
      ) : (
        <LibraryList
          key={filter}
          items={filtered}
          label="Bookmarks"
          className="space-y-1.5"
        >
          {(item) => {
            const isSameChapter =
              item.book === currentBook && item.chapter === currentChapter;
            return (
              <li
                key={`${item.book}-${item.chapter}-${item.verse}`}
                className="flex items-start justify-between gap-2 rounded-xl border border-border/70 bg-card/60 px-3 py-2.5"
              >
                <Link
                  href={
                    chapterHref(item.book, item.chapter, linkEdition) +
                    verseHash(item.verse)
                  }
                  prefetch={false}
                  onNavigate={(event) => {
                    onClose();
                    if (isSameChapter) {
                      event.preventDefault();
                      onSelectVerse(item.verse);
                    }
                  }}
                  className="min-w-0 flex-1 hover:text-primary"
                >
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-semibold text-primary">
                      {item.book} {item.chapter}:{item.verse}
                    </span>
                    <span
                      lang="ja"
                      className="font-serif text-xs text-muted-foreground"
                    >
                      {japaneseNames[item.book]}
                    </span>
                  </div>
                  {item.snippet && (
                    <p
                      lang="ja"
                      className="mt-1 line-clamp-1 font-serif text-sm text-foreground/85"
                    >
                      {item.snippet}
                    </p>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    onRemoveBookmark(item.book, item.chapter, item.verse)
                  }
                  aria-label={`Remove bookmark ${item.book} ${item.chapter}:${item.verse}`}
                  className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
                >
                  <Trash aria-hidden className="size-3.5" />
                </button>
              </li>
            );
          }}
        </LibraryList>
      )}
    </div>
  );
}

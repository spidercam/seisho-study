"use client";

import { Note, Trash } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  filterLibrary,
  LibraryFilter,
  LibraryList,
} from "@/components/study-library-shared";
import japaneseNames from "@/data/japanese-book-names.json";
import type {
  HighlightColor,
  VerseHighlight,
  VerseNote,
} from "@/hooks/use-study-library";
import {
  type BookName,
  chapterHref,
  type Edition,
  verseHash,
} from "@/lib/chapter";
import { cn } from "@/lib/utils";

const HIGHLIGHT_DOT: Record<HighlightColor, string> = {
  yellow: "bg-amber-400 dark:bg-amber-300",
  green: "bg-emerald-400 dark:bg-emerald-400",
  blue: "bg-sky-400 dark:bg-sky-400",
  rose: "bg-rose-400 dark:bg-rose-400",
};

export function StudyLibraryNotesTab({
  notes,
  highlights,
  verseCounts,
  currentBook,
  currentChapter,
  linkEdition,
  onDeleteNote,
  onRemoveHighlight,
  onSelectVerse,
  onClose,
}: {
  notes: VerseNote[];
  highlights: VerseHighlight[];
  verseCounts: Record<BookName, number[]> | null;
  currentBook: BookName;
  currentChapter: number;
  linkEdition?: Edition["id"];
  onDeleteNote: (
    book: BookName,
    chapter: number,
    verse: number,
    end?: number,
  ) => void;
  onRemoveHighlight: (book: BookName, chapter: number, verse: number) => void;
  onSelectVerse: (verse: number) => void;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState("");
  const filteredNotes = useMemo(
    () => filterLibrary(notes, filter, verseCounts),
    [notes, filter, verseCounts],
  );
  const filteredHighlights = useMemo(
    () => filterLibrary(highlights, filter, verseCounts),
    [highlights, filter, verseCounts],
  );

  if (notes.length + highlights.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-muted-foreground">
        <Note aria-hidden className="mx-auto mb-2.5 size-6 opacity-40" />
        <p>No verse notes or highlights yet.</p>
        <p className="mt-1 text-xs">
          Click the note icon beside any verse in the reader to add a highlight
          color or personal study note.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <LibraryFilter
        value={filter}
        onChange={setFilter}
        label="Filter notes and highlights"
        placeholder="Filter by reference, note text, or color…"
      />

      {filteredNotes.length === 0 && filteredHighlights.length === 0 ? (
        <p
          role="status"
          className="py-6 text-center text-sm text-muted-foreground"
        >
          No matching notes or highlights.
        </p>
      ) : (
        <>
          {filteredNotes.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-[0.7rem] font-semibold tracking-wide text-muted-foreground uppercase">
                Personal Notes ({filteredNotes.length})
              </h3>
              <LibraryList
                key={filter}
                items={filteredNotes}
                label="Notes"
                className="space-y-2"
              >
                {(item) => {
                  const hash = item.end
                    ? `#v${item.verse}-${item.end}`
                    : verseHash(item.verse);
                  const isSameChapter =
                    item.book === currentBook &&
                    item.chapter === currentChapter;
                  return (
                    <li
                      key={`note-${item.book}-${item.chapter}-${item.verse}-${item.end ?? ""}`}
                      className="flex items-start justify-between gap-2 rounded-xl border border-border/70 bg-card/60 px-3 py-2.5"
                    >
                      <Link
                        href={
                          chapterHref(item.book, item.chapter, linkEdition) +
                          hash
                        }
                        prefetch={false}
                        onNavigate={(event) => {
                          onClose();
                          if (isSameChapter && item.end) {
                            event.preventDefault();
                            window.location.hash = hash;
                          } else if (isSameChapter) {
                            event.preventDefault();
                            onSelectVerse(item.verse);
                          }
                        }}
                        className="min-w-0 flex-1 hover:text-primary"
                      >
                        <div className="flex items-baseline gap-2">
                          <span className="text-sm font-semibold text-primary">
                            {item.book} {item.chapter}:{item.verse}
                            {item.end ? `–${item.end}` : ""}
                          </span>
                          <span
                            lang="ja"
                            className="font-serif text-xs text-muted-foreground"
                          >
                            {japaneseNames[item.book]}
                          </span>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-foreground">
                          {item.text}
                        </p>
                        {item.snippet && (
                          <p
                            lang="ja"
                            className="mt-1 line-clamp-1 font-serif text-xs text-muted-foreground"
                          >
                            {item.snippet}
                          </p>
                        )}
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          onDeleteNote(
                            item.book,
                            item.chapter,
                            item.verse,
                            item.end,
                          )
                        }
                        aria-label={`Delete note for ${item.book} ${item.chapter}:${item.verse}${item.end ? `–${item.end}` : ""}`}
                        className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
                      >
                        <Trash aria-hidden className="size-3.5" />
                      </button>
                    </li>
                  );
                }}
              </LibraryList>
            </div>
          )}

          {filteredHighlights.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-[0.7rem] font-semibold tracking-wide text-muted-foreground uppercase">
                Highlights ({filteredHighlights.length})
              </h3>
              <LibraryList
                key={filter}
                items={filteredHighlights}
                label="Highlights"
                className="space-y-1.5"
              >
                {(item) => {
                  const isSameChapter =
                    item.book === currentBook &&
                    item.chapter === currentChapter;
                  return (
                    <li
                      key={`hl-${item.book}-${item.chapter}-${item.verse}`}
                      className="flex items-start justify-between gap-2 rounded-xl border border-border/70 bg-card/60 px-3 py-2"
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
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden
                            className={cn(
                              "size-2.5 shrink-0 rounded-full",
                              HIGHLIGHT_DOT[item.color],
                            )}
                          />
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
                            className="mt-1 line-clamp-1 font-serif text-xs text-foreground/85"
                          >
                            {item.snippet}
                          </p>
                        )}
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          onRemoveHighlight(item.book, item.chapter, item.verse)
                        }
                        aria-label={`Remove highlight for ${item.book} ${item.chapter}:${item.verse}`}
                        className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
                      >
                        <Trash aria-hidden className="size-3.5" />
                      </button>
                    </li>
                  );
                }}
              </LibraryList>
            </div>
          )}
        </>
      )}
    </div>
  );
}

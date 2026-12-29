"use client";

import {
  BookmarkSimple,
  CaretLeft,
  CaretRight,
  Clock,
  MagnifyingGlass,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";
import type * as React from "react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  isAnchorOutsidePress,
  Popover,
  PopoverContent,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BookLabel,
  chapterHref,
  shortNames,
  verseHash,
} from "@/components/verse-navigator";
import japaneseNames from "@/data/japanese-book-names.json";
import {
  type RecentPassage,
  readRecentPassages,
} from "@/hooks/use-reading-history";
import { readBookmarks, type VerseBookmark } from "@/hooks/use-study-library";
import { loadVerseCounts } from "@/lib/assets";
import {
  type BookName,
  bookNames,
  type Edition,
  meijiBookNames,
  normalizeJapaneseSearch,
  testamentFor,
  testaments,
} from "@/lib/chapter";

const LANGUAGE_KEY = "seisho-study-book-language";

export function VerseNavigatorPanel({
  open,
  onOpenChange,
  anchorRef,
  book,
  chapterNumber,
  chapterCount,
  activeVerse,
  linkEdition,
  onSelectVerse,
  align = "start",
  initialVerseCounts,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchorRef: React.RefObject<HTMLElement | null>;
  book?: BookName;
  chapterNumber?: number;
  chapterCount?: number;
  activeVerse?: number;
  linkEdition?: Edition["id"];
  onSelectVerse?: (verse: number) => void;
  align?: "start" | "center";
  initialVerseCounts?: Record<BookName, number[]>;
}) {
  const hasCurrent = book !== undefined && chapterNumber !== undefined;
  const defaultBook: BookName = book ?? "Genesis";

  const [verseCounts, setVerseCounts] = useState<Record<
    BookName,
    number[]
  > | null>(initialVerseCounts ?? null);
  const [recentPassages, setRecentPassages] = useState<RecentPassage[]>([]);
  const [bookmarks, setBookmarks] = useState<VerseBookmark[]>([]);
  const [selectedBook, setSelectedBook] = useState<BookName>(defaultBook);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null);
  const [language, setLanguage] = useState<"en" | "ja">(() => {
    try {
      return localStorage.getItem(LANGUAGE_KEY) === "ja" ? "ja" : "en";
    } catch {
      return "en";
    }
  });
  const japanese = language === "ja";

  function bookLabel(name: BookName) {
    return japanese ? (
      <span lang="ja">{japaneseNames[name]}</span>
    ) : (
      <BookLabel book={name} />
    );
  }

  const [query, setQuery] = useState("");
  const selectedBookRef = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<number | "current" | null>(null);

  useEffect(() => {
    if (initialVerseCounts) return;
    let active = true;
    loadVerseCounts().then((counts) => {
      if (active) setVerseCounts(counts);
    });
    return () => {
      active = false;
    };
  }, [initialVerseCounts]);

  useEffect(() => {
    if (open) {
      setSelectedBook(defaultBook);
      setQuery("");
      setSelectedChapter(null);
      setRecentPassages(
        readRecentPassages()
          .filter(
            (item) =>
              !(
                hasCurrent &&
                item.book === book &&
                item.chapter === chapterNumber
              ),
          )
          .slice(0, 3),
      );
      setBookmarks(readBookmarks().slice(0, 4));
    }
  }, [open, book, chapterNumber, defaultBook, hasCurrent]);

  const filter = normalizeJapaneseSearch(query);
  const testament = testamentFor(selectedBook);
  const matches = filter
    ? bookNames.filter((name) => {
        if (normalizeJapaneseSearch(name).includes(filter)) return true;
        if (normalizeJapaneseSearch(japaneseNames[name]).includes(filter)) {
          return true;
        }
        const meijiName = meijiBookNames[name];
        if (meijiName && normalizeJapaneseSearch(meijiName).includes(filter)) {
          return true;
        }
        const short = shortNames[name];
        return short ? normalizeJapaneseSearch(short).includes(filter) : false;
      })
    : testament.books;

  const focusGrid = useCallback((target: number | "current") => {
    const grid = gridRef.current;
    if (!grid) return;
    const item =
      target === "current"
        ? grid.querySelector("[aria-current]")
        : grid.children[target - 1];
    const cell = item ?? grid.firstElementChild;
    if (cell instanceof HTMLElement) cell.focus();
  }, []);

  // Move focus as soon as the replacement grid is mounted, before the next keypress.
  useLayoutEffect(() => {
    if (pendingFocus.current !== null) {
      focusGrid(pendingFocus.current);
      pendingFocus.current = null;
    }
  }, [focusGrid, selectedBook, selectedChapter]);

  function showPassage(
    name: BookName,
    chapter: number | null,
    target: number | "current" = "current",
  ) {
    setQuery("");
    if (name === selectedBook && chapter === selectedChapter) {
      focusGrid(target);
      return;
    }
    pendingFocus.current = target;
    setSelectedBook(name);
    setSelectedChapter(chapter);
  }

  useLayoutEffect(() => {
    if (open && !query) {
      selectedBookRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [open, selectedBook, query, language]);

  const current =
    hasCurrent && selectedBook === book && selectedChapter === chapterNumber;
  const label =
    "flex min-h-11 shrink-0 flex-wrap content-center items-baseline justify-between gap-x-2 px-3 pt-1 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase sm:px-4";
  const cell =
    "flex h-10 items-center justify-center rounded-lg bg-muted/45 font-medium tabular-nums transition-colors hover:bg-primary/15 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring [&[aria-current]]:bg-primary [&[aria-current]]:text-primary-foreground";

  const selectedBookCounts = verseCounts?.[selectedBook];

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
        align={align}
        sideOffset={8}
        collisionAvoidance={{ side: "shift", align: "shift" }}
        aria-label="Choose a passage"
        initialFocus={() => {
          gridRef.current
            ?.querySelector("[aria-current]")
            ?.scrollIntoView({ block: "nearest" });
          return selectedBookRef.current;
        }}
        finalFocus={anchorRef}
        className="max-h-[min(78dvh,var(--available-height))] w-[min(31rem,100vw-2rem)] gap-0 overflow-hidden rounded-2xl p-0 shadow-xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2 sm:px-4">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-1.5 rounded-lg border bg-popover px-2 focus-within:ring-2 focus-within:ring-ring">
            <MagnifyingGlass
              aria-hidden
              className="size-3.5 shrink-0 text-muted-foreground"
            />
            <input
              type="search"
              aria-label="Filter books"
              placeholder="Search books (EN / 日本語)"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.nativeEvent.isComposing &&
                  matches.length
                ) {
                  event.preventDefault();
                  showPassage(matches[0], null);
                }
              }}
              className="w-full min-w-0 text-base outline-none placeholder:text-sm sm:text-sm"
            />
          </label>
        </div>

        {bookmarks.length > 0 && !filter && (
          <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border/60 bg-primary/5 px-3 py-1.5 text-xs sm:px-4">
            <BookmarkSimple
              aria-hidden
              className="size-3 shrink-0 fill-primary text-primary"
            />
            <span className="shrink-0 font-medium text-muted-foreground">
              Saved:
            </span>
            {bookmarks.map((item) => {
              const isSameChapter =
                hasCurrent &&
                item.book === book &&
                item.chapter === chapterNumber;
              return (
                <Link
                  key={`${item.book}-${item.chapter}-${item.verse}`}
                  href={
                    chapterHref(item.book, item.chapter, linkEdition) +
                    verseHash(item.verse)
                  }
                  prefetch={false}
                  onNavigate={(event) => {
                    onOpenChange(false);
                    if (isSameChapter && onSelectVerse) {
                      event.preventDefault();
                      onSelectVerse(item.verse);
                    }
                  }}
                  className="shrink-0 rounded-full border border-primary/25 bg-popover px-2.5 py-0.5 font-medium text-foreground/90 transition-colors hover:border-primary/60 hover:text-primary"
                >
                  {bookLabel(item.book)} {item.chapter}:{item.verse}
                </Link>
              );
            })}
          </div>
        )}

        {recentPassages.length > 0 && !filter && (
          <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border/60 bg-muted/25 px-3 py-1.5 text-xs sm:px-4">
            <Clock
              aria-hidden
              className="size-3 shrink-0 text-muted-foreground"
            />
            <span className="shrink-0 font-medium text-muted-foreground">
              Recent:
            </span>
            {recentPassages.map((item) => (
              <Link
                key={`${item.book}-${item.chapter}`}
                href={
                  chapterHref(item.book, item.chapter, linkEdition) +
                  verseHash(item.verse)
                }
                prefetch={false}
                onNavigate={() => onOpenChange(false)}
                className="shrink-0 rounded-full border border-border/70 bg-popover px-2.5 py-0.5 font-medium text-foreground/90 transition-colors hover:border-primary/60 hover:text-primary"
              >
                {bookLabel(item.book)} {item.chapter}
                {item.verse > 1 ? `:${item.verse}` : ""}
              </Link>
            ))}
          </div>
        )}

        <fieldset
          aria-label="Testament"
          className="mx-3 mt-2 flex shrink-0 gap-1 rounded-xl bg-muted p-1 sm:mx-4"
        >
          {testaments.map((group) => (
            <button
              key={group.name}
              type="button"
              aria-pressed={!filter && group === testament}
              className="min-h-10 flex-1 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-popover aria-pressed:text-primary aria-pressed:shadow-sm sm:text-sm"
              onClick={() => {
                setQuery("");
                if (group !== testament) {
                  setSelectedBook(
                    hasCurrent && group === testamentFor(book)
                      ? book
                      : group.books[0],
                  );
                  setSelectedChapter(null);
                }
              }}
            >
              {group.name}
              <span
                aria-hidden="true"
                className="ml-1.5 text-xs tabular-nums opacity-75"
              >
                {group.books.length}
              </span>
            </button>
          ))}
        </fieldset>
        <div className="grid h-[24.5rem] min-h-0 grid-cols-[42%_1fr] sm:grid-cols-[36%_1fr]">
          <div className="flex min-h-0 flex-col border-r bg-muted/25">
            <fieldset
              aria-label="Book name language"
              className="mx-1.5 mt-2 flex shrink-0 rounded-lg bg-muted p-0.5"
            >
              {(["en", "ja"] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  lang={lang}
                  aria-label={lang === "en" ? "English" : "日本語"}
                  aria-pressed={language === lang}
                  className="h-8 flex-1 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-popover aria-pressed:text-primary aria-pressed:shadow-sm"
                  onClick={() => {
                    setLanguage(lang);
                    try {
                      localStorage.setItem(LANGUAGE_KEY, lang);
                    } catch {
                      // The picker still works when storage is unavailable.
                    }
                  }}
                >
                  {lang === "ja" ? (
                    "日本語"
                  ) : (
                    <>
                      <span className="sm:hidden">EN</span>
                      <span className="hidden sm:inline">English</span>
                    </>
                  )}
                </button>
              ))}
            </fieldset>
            <fieldset
              className="overflow-y-auto overscroll-contain p-1.5"
              aria-label="Books"
            >
              {matches.map((name) => (
                <button
                  key={name}
                  type="button"
                  ref={name === selectedBook ? selectedBookRef : undefined}
                  aria-label={japanese ? japaneseNames[name] : name}
                  lang={language}
                  aria-current={
                    hasCurrent && name === book ? "true" : undefined
                  }
                  aria-pressed={name === selectedBook}
                  className="flex min-h-11 w-full items-center justify-between gap-1 rounded-lg px-1.5 py-1 text-left text-[13px] font-medium wrap-anywhere transition-colors hover:bg-muted aria-pressed:bg-primary/12 aria-pressed:text-primary sm:px-3 sm:text-sm"
                  onClick={() => showPassage(name, null)}
                >
                  <span>{bookLabel(name)}</span>
                  {filter && (
                    <span className="text-[10px] text-muted-foreground">
                      {testamentFor(name) === testaments[0] ? "OT" : "NT"}
                    </span>
                  )}
                  {!filter && hasCurrent && name === book && (
                    <BookmarkSimple
                      aria-label="Current book"
                      className="size-3.5 shrink-0 fill-primary text-primary"
                    />
                  )}
                </button>
              ))}
              {!matches.length && (
                <p
                  role="status"
                  className="px-2 py-3 text-xs text-muted-foreground"
                >
                  No matches
                </p>
              )}
            </fieldset>
          </div>
          <div className="flex min-h-0 min-w-0 flex-col">
            {selectedChapter === null ? (
              <h3 className={label} aria-live="polite">
                <span className="text-sm font-semibold tracking-normal text-foreground normal-case">
                  {bookLabel(selectedBook)}
                </span>
                {selectedBookCounts ? (
                  <span className="ml-auto text-[10px] tracking-wide sm:text-[11px]">
                    {selectedBookCounts.length}{" "}
                    {selectedBookCounts.length === 1 ? "chapter" : "chapters"}
                  </span>
                ) : null}
              </h3>
            ) : (
              <div className="shrink-0 pt-1">
                <div className="flex items-center justify-between gap-1 px-1 sm:px-2">
                  <button
                    type="button"
                    aria-label="Back to chapters"
                    className="flex min-h-10 items-center gap-0.5 rounded-lg px-1 text-xs font-medium hover:bg-muted sm:text-sm"
                    onClick={() =>
                      showPassage(selectedBook, null, selectedChapter)
                    }
                  >
                    <CaretLeft aria-hidden className="size-4" />
                    <span>
                      {bookLabel(selectedBook)} {selectedChapter}
                    </span>
                  </button>
                  <Link
                    className="flex min-h-10 items-center gap-1 rounded-lg px-1 text-xs font-medium text-primary hover:bg-primary/10 sm:px-2"
                    aria-label="Read chapter"
                    href={chapterHref(
                      selectedBook,
                      selectedChapter,
                      linkEdition,
                    )}
                    onNavigate={(event) => {
                      onOpenChange(false);
                      if (current && onSelectVerse) {
                        event.preventDefault();
                        onSelectVerse(1);
                      }
                    }}
                  >
                    <span>
                      Read<span className="hidden sm:inline"> chapter</span>
                    </span>{" "}
                    <CaretRight aria-hidden className="size-3.5" />
                  </Link>
                </div>
                {selectedBookCounts ? (
                  <h3
                    aria-live="polite"
                    className="px-3 pt-1 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase sm:px-4"
                  >
                    <span className="sr-only">
                      {bookLabel(selectedBook)} {selectedChapter}{" "}
                    </span>
                    {selectedBookCounts[selectedChapter - 1]} verses
                  </h3>
                ) : null}
              </div>
            )}
            {/* biome-ignore lint/a11y/noStaticElementInteractions: delegates arrow-key navigation across child chapter/verse buttons and links */}
            <div
              key={`${selectedBook}-${selectedChapter}`}
              ref={gridRef}
              className="grid auto-rows-max grid-cols-[repeat(auto-fill,minmax(2.35rem,1fr))] gap-1 overflow-y-auto overscroll-contain p-2 sm:gap-1.5 sm:p-3 sm:pt-2"
              onKeyDown={(event) => {
                const grid = event.currentTarget;
                if (!event.key.startsWith("Arrow")) return;
                const columns =
                  getComputedStyle(grid).gridTemplateColumns.split(" ").length;
                const steps: Record<string, number> = {
                  ArrowLeft: -1,
                  ArrowRight: 1,
                  ArrowUp: -columns,
                  ArrowDown: columns,
                };
                if (!(event.key in steps)) return;
                event.preventDefault();
                const index = Array.prototype.indexOf.call(
                  grid.children,
                  event.target,
                );
                if (index < 0) return;
                const next = grid.children[index + steps[event.key]] as
                  | HTMLElement
                  | undefined;
                next?.focus();
              }}
            >
              {!selectedBookCounts ? (
                <>
                  <span className="sr-only" role="status">
                    Loading chapters…
                  </span>
                  {Array.from(
                    {
                      length:
                        selectedBook === book && chapterCount
                          ? chapterCount
                          : 18,
                    },
                    (_, i) => i + 1,
                  ).map((slot) => (
                    <Skeleton
                      key={`chapter-skeleton-${slot}`}
                      className="h-10 rounded-lg"
                    />
                  ))}
                </>
              ) : selectedChapter === null ? (
                Array.from(
                  { length: selectedBookCounts.length },
                  (_, i) => i + 1,
                ).map((chapter) => (
                  <button
                    key={`${selectedBook}-${chapter}`}
                    type="button"
                    className={cell}
                    aria-label={`Chapter ${chapter}`}
                    aria-current={
                      hasCurrent &&
                      selectedBook === book &&
                      chapter === chapterNumber
                        ? "page"
                        : undefined
                    }
                    onClick={() => showPassage(selectedBook, chapter)}
                  >
                    {chapter}
                  </button>
                ))
              ) : (
                Array.from(
                  { length: selectedBookCounts[selectedChapter - 1] },
                  (_, i) => {
                    const verse = i + 1;
                    return (
                      <Link
                        key={verse}
                        prefetch={false}
                        className={cell}
                        aria-label={`Verse ${verse}`}
                        aria-current={
                          current && verse === activeVerse
                            ? "location"
                            : undefined
                        }
                        href={
                          chapterHref(
                            selectedBook,
                            selectedChapter,
                            linkEdition,
                          ) + verseHash(verse)
                        }
                        onNavigate={(event) => {
                          onOpenChange(false);
                          if (current && onSelectVerse) {
                            event.preventDefault();
                            onSelectVerse(verse);
                          }
                        }}
                      >
                        {verse}
                      </Link>
                    );
                  },
                )
              )}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

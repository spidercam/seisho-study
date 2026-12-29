"use client";

import { Menu } from "@base-ui/react/menu";
import {
  BookmarkSimple,
  Check,
  Copy,
  Highlighter,
  Note,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react/ssr";
import {
  Fragment,
  memo,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import type { BookView } from "@/components/book-pages";
import {
  type BookName,
  type CompactToken,
  type CompactVerse,
  chapterHref,
  type Edition,
  type Gloss,
  type Translation,
  verseHash,
} from "@/lib/chapter";
import { annotatedTokens } from "@/lib/reading-tools";
import { withBasePath } from "@/lib/site";
import { HIGHLIGHT_COLORS, type HighlightColor } from "@/lib/study-export";
import { cn } from "@/lib/utils";
import { alignVerseWords } from "@/lib/word-align";
export const HIGHLIGHT_SWATCH: Record<
  HighlightColor,
  { label: string; dotClass: string }
> = {
  yellow: { label: "Amber", dotClass: "bg-amber-400 dark:bg-amber-300" },
  green: { label: "Sage", dotClass: "bg-emerald-400 dark:bg-emerald-400" },
  blue: { label: "Sky", dotClass: "bg-sky-400 dark:bg-sky-400" },
  rose: { label: "Rose", dotClass: "bg-rose-400 dark:bg-rose-400" },
};

function plainJapaneseText(tokens: readonly CompactToken[]): string {
  return tokens
    .map((token) => (typeof token === "string" ? token : token[0]))
    .join("");
}

type HoveredWord =
  { side: "ja"; glossKey: string } | { side: "en"; enIdx: number };

const noopSubscribe = () => () => {};
export const VerseRow = memo(function VerseRow({
  book,
  chapterNumber,
  linkEdition,
  verse,
  bookView,
  known,
  rangeNotes,
  onRange,
  selected,
  editionId,
  showEnglish,
  translation,
  english,
  glosses,
  activeGlossKey,
  bookmarked,
  highlightColor,
  noteText,
  onToggleBookmark,
  onSaveNote,
  onSetHighlight,
  onJumpToVerse,
}: {
  book: BookName;
  chapterNumber: number;
  linkEdition?: Edition["id"];
  verse: CompactVerse;
  bookView?: BookView;
  editionId: Edition["id"];
  known?: ReadonlySet<string>;
  rangeNotes?: { end: number; text: string }[];
  onRange: (start: number, end?: number) => void;
  selected: boolean;
  showEnglish: boolean;
  translation: Translation;
  english: string[];
  glosses?: Record<string, Gloss> | null;
  activeGlossKey?: string;
  bookmarked?: boolean;
  highlightColor?: HighlightColor;
  noteText?: string;
  onToggleBookmark?: (verseNumber: number, snippet: string) => void;
  onSaveNote?: (verseNumber: number, text: string, snippet: string) => void;
  onSetHighlight?: (
    verseNumber: number,
    color: HighlightColor | null,
    snippet: string,
  ) => void;
  onJumpToVerse: (verseNumber: number, updateHash?: boolean) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [hovered, setHovered] = useState<HoveredWord | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const noteInput = useRef<HTMLTextAreaElement>(null);
  const [pointerMenu, setPointerMenu] = useState(false);
  const focusNote = useRef(false);
  const [draftNote, setDraftNote] = useState(noteText ?? "");

  useEffect(() => {
    if (!editorOpen) {
      setDraftNote(noteText ?? "");
    } else if (bookView) {
      requestAnimationFrame(() => {
        noteInput.current
          ?.closest(".book-note-editor")
          ?.scrollIntoView({ block: "nearest", behavior: "instant" });
      });
    }
  }, [editorOpen, noteText, bookView]);

  const tokens = useMemo(
    () => (editionId === "kougo" ? verse.t : annotatedTokens(verse.t)),
    [editionId, verse.t],
  );

  const verseEnd = verse.end ?? verse.n;
  const verseLabel = verse.end ? `${verse.n}–${verse.end}` : String(verse.n);
  const reference = `${book} ${chapterNumber}:${verseLabel}`;
  const englishNumbers = useMemo(
    () =>
      Array.from({ length: verseEnd - verse.n + 1 }, (_, idx) => verse.n + idx),
    [verse.n, verseEnd],
  );
  const englishTexts = useMemo(
    () => englishNumbers.map((num) => english[num - 1] || "[Omitted in BSB]"),
    [english, englishNumbers],
  );

  const alignment = useMemo(() => {
    if (!showEnglish || !glosses) return null;
    return alignVerseWords(verse.t, englishTexts, glosses);
  }, [showEnglish, glosses, verse.t, englishTexts]);

  const activeJaKey =
    hovered?.side === "ja"
      ? hovered.glossKey
      : hovered === null
        ? activeGlossKey
        : undefined;

  const highlightedEnIndices = useMemo(() => {
    if (!alignment || !activeJaKey) return null;
    return alignment.jaToEn.get(activeJaKey) ?? null;
  }, [alignment, activeJaKey]);

  const highlightedJaKeys = useMemo(() => {
    if (hovered?.side === "en" && alignment) {
      return alignment.enToJa.get(hovered.enIdx) ?? null;
    }
    return null;
  }, [alignment, hovered]);

  const handlePointerOver = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "touch") return;
      const target = event.target;
      if (!(target instanceof Element)) return;

      const jaToken = target.closest<HTMLElement>(".gloss-token[data-g]");
      if (jaToken) {
        const glossKey = jaToken.dataset.g;
        if (!glossKey) return;
        setHovered((prev) =>
          prev && prev.side === "ja" && prev.glossKey === glossKey
            ? prev
            : { side: "ja", glossKey },
        );
        return;
      }

      const enWord = target.closest<HTMLElement>(".en-word[data-en-idx]");
      if (enWord) {
        const enIdx = Number(enWord.dataset.enIdx);
        if (!Number.isNaN(enIdx)) {
          setHovered((prev) =>
            prev && prev.side === "en" && prev.enIdx === enIdx
              ? prev
              : { side: "en", enIdx },
          );
          return;
        }
      }

      setHovered((prev) => (prev === null ? prev : null));
    },
    [],
  );

  const handlePointerLeave = useCallback(() => {
    setHovered((prev) => (prev === null ? prev : null));
  }, []);

  const handleCopy = useCallback(() => {
    const jaText = plainJapaneseText(verse.t);
    const enText = englishTexts.join(" ");
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}${withBasePath(chapterHref(book, chapterNumber, linkEdition))}${verseHash(verse.n)}`
        : "";

    const lines = [
      `${book} ${chapterNumber}:${verseLabel}`,
      jaText,
      showEnglish ? `${enText} (${translation})` : "",
      url,
    ].filter(Boolean);

    navigator.clipboard
      ?.writeText(lines.join("\n"))
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {});
  }, [
    book,
    chapterNumber,
    englishTexts,
    linkEdition,
    showEnglish,
    translation,
    verse.n,
    verse.t,
    verseLabel,
  ]);

  const isCurrent = () => {
    const n = bookView?.store.get();
    return n !== undefined && n >= verse.n && n <= verseEnd;
  };
  const active = useSyncExternalStore(
    bookView?.store.subscribe ?? noopSubscribe,
    isCurrent,
    () => false,
  );
  const menu = (
    <>
      <Menu.Root
        modal={false}
        onOpenChange={(open, { event }) => {
          if (open)
            setPointerMenu(
              (event instanceof MouseEvent && event.detail > 0) ||
                (event instanceof PointerEvent && !!event.pointerType),
            );
        }}
      >
        <Menu.Trigger
          data-marked={bookmarked || copied || undefined}
          aria-label={`Verse actions for ${reference}${bookmarked ? ", bookmarked" : ""}`}
          className="verse-menu-trigger print-hidden inline-flex size-8 items-center justify-center rounded-md text-muted-foreground ring-1 ring-inset ring-transparent transition-[background-color,color,box-shadow,opacity,transform] duration-150 ease-out hover:bg-primary/12 hover:text-primary hover:ring-primary/25 data-popup-open:bg-primary/16 data-popup-open:text-primary data-popup-open:ring-primary/35"
        >
          {copied ? (
            <Check aria-hidden className="size-4 text-primary" />
          ) : bookmarked ? (
            <BookmarkSimple
              aria-hidden
              weight="fill"
              className="size-4 text-primary"
            />
          ) : (
            <Plus aria-hidden className="size-4" />
          )}
        </Menu.Trigger>
        <span className="sr-only" role="status">
          {copied ? `Copied ${reference}` : ""}
        </span>
        <Menu.Portal>
          <Menu.Positioner
            positionMethod="fixed"
            side="bottom"
            align="start"
            sideOffset={4}
            collisionPadding={8}
            className="z-50"
          >
            <Menu.Popup
              data-pointer={pointerMenu || undefined}
              aria-label={`Verse actions for ${reference}`}
              finalFocus={() => {
                if (!focusNote.current) return true;
                focusNote.current = false;
                return noteInput.current ?? true;
              }}
              className="verse-menu max-h-[var(--available-height)] w-56 max-w-[var(--available-width)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover p-1 text-sm text-popover-foreground shadow-md outline-none"
            >
              <div
                aria-hidden
                className="px-3 py-1.5 text-xs font-medium text-muted-foreground tabular-nums"
              >
                {reference}
              </div>
              {onToggleBookmark && (
                <Menu.Item
                  onClick={() =>
                    onToggleBookmark(
                      verse.n,
                      plainJapaneseText(verse.t).slice(0, 48),
                    )
                  }
                >
                  <BookmarkSimple
                    weight={bookmarked ? "fill" : "regular"}
                    className={cn("size-4", bookmarked && "text-primary")}
                    aria-hidden
                  />
                  {bookmarked ? "Remove bookmark" : "Bookmark"}
                </Menu.Item>
              )}
              {(onSaveNote || onSetHighlight) && (
                <Menu.Item
                  onClick={() => {
                    focusNote.current = true;
                    setEditorOpen(true);
                  }}
                >
                  <Highlighter className="size-4" aria-hidden />
                  {editorOpen || noteText || highlightColor
                    ? "Edit note or highlight"
                    : "Add note or highlight"}
                </Menu.Item>
              )}
              <Menu.Item onClick={() => onRange(verse.n)}>
                <Plus className="size-4" aria-hidden />
                Select passage
              </Menu.Item>
              <Menu.Item onClick={handleCopy}>
                <Copy className="size-4" aria-hidden />
                Copy verse and link
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </>
  );
  const details = (
    <>
      {/* English and study notes */}
      <div
        lang="en"
        className="english-cell"
        aria-hidden={!showEnglish}
        inert={!showEnglish}
      >
        <div className="english-cell-clip">
          <div className="english-cell-inner pb-3 pr-2 pl-[3.125rem] sm:pr-3 sm:pl-[3.375rem] md:py-3 md:pr-4 md:pl-7">
            <div className="en-verse-offset">
              <p className="scripture-en">
                {englishNumbers.map((num, idx) => (
                  <span key={num}>
                    {idx > 0 ? " " : null}
                    <button
                      type="button"
                      tabIndex={showEnglish ? 0 : -1}
                      onClick={() => onJumpToVerse(num, true)}
                      aria-label={`${translation} verse ${num}`}
                      className={cn(
                        "verse-mark mr-1 cursor-pointer align-baseline text-[0.75em] font-medium text-muted-foreground transition-colors hover:text-foreground group-data-[active=true]:font-semibold group-data-[active=true]:text-primary",
                        idx === 0 && "hidden md:inline-block",
                      )}
                    >
                      {num}
                    </button>
                    <span>
                      {alignment
                        ? (() => {
                            let offset = 0;
                            return alignment.verses[idx].map((seg) => {
                              const start = offset;
                              offset += seg.text.length;
                              return seg.kind === "word" &&
                                alignment.enToJa.has(seg.index) ? (
                                <span
                                  key={seg.index}
                                  className="en-word"
                                  data-en-idx={seg.index}
                                  data-aligned={
                                    highlightedEnIndices?.has(seg.index)
                                      ? "true"
                                      : undefined
                                  }
                                >
                                  {seg.text}
                                </span>
                              ) : (
                                <Fragment key={`t-${start}`}>
                                  {seg.text}
                                </Fragment>
                              );
                            });
                          })()
                        : englishTexts[idx]}
                    </span>
                  </span>
                ))}
              </p>
            </div>
          </div>
        </div>
      </div>
      {rangeNotes?.map((n) => (
        <button
          key={n.end}
          type="button"
          onClick={() => onRange(verse.n, n.end)}
          className="print-hidden col-span-full mx-3 mb-2 rounded-lg border bg-note-surface/60 px-3 py-2 text-left text-xs leading-relaxed"
        >
          <strong className="mr-2 text-note">
            {verse.n}–{n.end}
          </strong>
          {n.text}
        </button>
      ))}
      {/* Inline personal study note preview */}
      {!editorOpen && noteText && (
        <div className="print-hidden col-span-full px-3 pb-2.5 pl-9 sm:px-4 sm:pl-12">
          <button
            type="button"
            onClick={() => setEditorOpen(true)}
            className="flex w-full items-start gap-2 rounded-lg border border-border/70 bg-note-surface/60 px-3 py-2 text-left text-xs leading-relaxed text-foreground/90 transition-colors hover:border-primary/40"
          >
            <Note aria-hidden className="mt-0.5 size-3.5 shrink-0 text-note" />
            <span className="min-w-0 flex-1 whitespace-pre-wrap">
              {noteText}
            </span>
          </button>
        </div>
      )}
      {/* Inline personal note & highlight editor */}
      {editorOpen && (
        <div className="book-note-editor print-hidden col-span-full px-3 pb-3 pl-9 sm:px-4 sm:pl-12">
          <div className="space-y-2.5 rounded-xl border border-border bg-card/95 p-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[0.7rem] font-medium text-muted-foreground">
                  Highlight:
                </span>
                {HIGHLIGHT_COLORS.map((color) => {
                  const selected = highlightColor === color;
                  const meta = HIGHLIGHT_SWATCH[color];
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() =>
                        onSetHighlight?.(
                          verse.n,
                          selected ? null : color,
                          plainJapaneseText(verse.t).slice(0, 48),
                        )
                      }
                      aria-pressed={selected}
                      aria-label={`Highlight ${book} ${chapterNumber}:${verseLabel} ${meta.label}`}
                      title={
                        selected ? `Remove ${meta.label}` : `${meta.label}`
                      }
                      className={cn(
                        "flex size-6 items-center justify-center rounded-full border transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-ring",
                        selected
                          ? "border-primary ring-2 ring-primary/35"
                          : "border-border",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn("size-3.5 rounded-full", meta.dotClass)}
                      />
                    </button>
                  );
                })}
                {highlightColor && (
                  <button
                    type="button"
                    onClick={() =>
                      onSetHighlight?.(
                        verse.n,
                        null,
                        plainJapaneseText(verse.t).slice(0, 48),
                      )
                    }
                    className="ml-1 text-[0.7rem] text-muted-foreground hover:text-foreground hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close note editor"
                className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            </div>

            {onSaveNote && (
              <div className="space-y-2">
                <textarea
                  ref={noteInput}
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  rows={2}
                  placeholder={`Add a personal study note for ${book} ${chapterNumber}:${verseLabel}…`}
                  aria-label={`Personal note for ${book} ${chapterNumber}:${verseLabel}`}
                  className="w-full resize-y rounded-lg border border-border bg-background px-2.5 py-2 text-xs leading-relaxed text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                />
                <div className="flex items-center justify-between gap-2">
                  <div>
                    {noteText && (
                      <button
                        type="button"
                        onClick={() => {
                          onSaveNote(
                            verse.n,
                            "",
                            plainJapaneseText(verse.t).slice(0, 48),
                          );
                          setDraftNote("");
                          setEditorOpen(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-destructive hover:bg-destructive/10"
                      >
                        <Trash aria-hidden className="size-3" />
                        Delete note
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditorOpen(false)}
                      className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveNote(
                          verse.n,
                          draftNote,
                          plainJapaneseText(verse.t).slice(0, 48),
                        );
                        setEditorOpen(false);
                      }}
                      className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                    >
                      Save note
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
  const mark = (
    <span className="ja-verse-mark shrink-0">
      <button
        type="button"
        onClick={() => onJumpToVerse(verse.n, true)}
        aria-label={`Verse ${verseLabel}`}
        className="verse-mark cursor-pointer text-center text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground group-data-[active=true]:font-semibold group-data-[active=true]:text-primary"
      >
        {verseLabel}
      </button>
      {!bookView
        ? menu
        : active && bookView.actions
          ? createPortal(menu, bookView.actions)
          : null}
    </span>
  );
  const renderToken = (token: CompactToken, index: number) => (
    <CompactTokenView
      key={index}
      token={token}
      known={known}
      aligned={
        typeof token !== "string" && Boolean(highlightedJaKeys?.has(token[1]))
      }
    />
  );
  const renderBookUnit = (unit: BookUnit, index: number) => {
    if (typeof unit === "string") return unit;
    if (!unit.prefix && !unit.suffix) return renderToken(unit.token, index);
    return (
      <span key={index} className="book-kinsoku">
        {unit.prefix}
        {renderToken(unit.token, index)}
        {unit.suffix}
      </span>
    );
  };
  const [lead, body] = bookView
    ? splitVerseLead(groupKinsoku(tokens))
    : [[], []];
  const hasNote = Boolean(noteText || rangeNotes?.length);
  return (
    <div
      id={`v${verse.n}`}
      data-verse-anchor={verse.n}
      data-verse-end={verse.end}
      data-selected={selected || undefined}
      data-highlight={highlightColor}
      data-bookmarked={bookmarked || undefined}
      data-noted={hasNote || undefined}
      className="verse-row parallel-grid group relative rounded-md"
      onPointerOver={handlePointerOver}
      onPointerLeave={handlePointerLeave}
    >
      {/* Left column: Japanese Bungo verse */}
      <div className="ja-cell flex items-start gap-2 py-2.5 pr-2 pl-2.5 transition-[padding] duration-300 sm:gap-2.5 sm:pr-3 sm:pl-3.5 md:gap-3 md:py-3 md:pl-4">
        {!bookView && mark}
        <p lang="ja" className="scripture min-w-0 flex-1">
          {bookView ? (
            <>
              <span className="book-lead">
                {mark}
                {lead.map(renderBookUnit)}
              </span>
              {body.map(renderBookUnit)}
            </>
          ) : (
            tokens.map(renderToken)
          )}
        </p>
      </div>

      {!bookView
        ? details
        : active && bookView.details
          ? createPortal(details, bookView.details)
          : null}
    </div>
  );
});

type BookUnit =
  | string
  | {
      prefix?: string;
      token: Exclude<CompactToken, string>;
      suffix?: string;
    };

// Prevent kinsoku violations (orphaned periods/closing marks at column starts
// or opening quotes at column ends) across inline gloss-token <button> edges.
const TRAILING_KINSOKU =
  /^[、。，．・：；？！）」』】〉》〕］｝ー々ゝゞぁぃぅぇぉゃゅょっァィゥェォャュョッ]+/;
const OPENING_KINSOKU = /[「『（【〈《〔［｛]+$/;

function groupKinsoku(tokens: CompactToken[]): BookUnit[] {
  const units: BookUnit[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (typeof token === "string") {
      let str = token;
      const prev = units[units.length - 1];
      if (prev && typeof prev !== "string") {
        const trailing = str.match(TRAILING_KINSOKU)?.[0];
        if (trailing) {
          prev.suffix = (prev.suffix ?? "") + trailing;
          str = str.slice(trailing.length);
        }
      }
      if (str) units.push(str);
    } else {
      let prefix: string | undefined;
      const prev = units[units.length - 1];
      if (typeof prev === "string") {
        const opening = prev.match(OPENING_KINSOKU)?.[0];
        if (opening) {
          prefix = opening;
          const trimmed = prev.slice(0, prev.length - opening.length);
          if (trimmed) units[units.length - 1] = trimmed;
          else units.pop();
        }
      }
      units.push({ prefix, token });
    }
  }
  return units;
}

// Keep the small verse number with the first Japanese word. Plain text
// can span an entire sentence, so take just its opening characters.
function splitVerseLead(units: BookUnit[]): [BookUnit[], BookUnit[]] {
  const lead: BookUnit[] = [];
  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    if (typeof unit !== "string") {
      lead.push(unit);
      return [lead, units.slice(i + 1)];
    }
    const opening = unit.match(
      /^[「『（【]*[^「『（【][、。々」』）ぁぃぅぇぉゃゅょっァィゥェォャュョッー\p{M}]*/u,
    )?.[0];
    if (opening) {
      lead.push(opening);
      const body = units.slice(i + 1);
      if (opening.length < unit.length)
        body.unshift(unit.slice(opening.length));
      return [lead, body];
    }
    lead.push(unit);
  }
  return [lead, []];
}

function CompactTokenView({
  token,
  aligned,
  known,
}: {
  known?: ReadonlySet<string>;
  token: CompactToken;
  aligned?: boolean;
}) {
  if (typeof token === "string") return token;
  const [surface, glossKey, ruby] = token;

  return (
    <button
      type="button"
      className={cn(
        "gloss-token",
        glossKey.startsWith("grammar:") && "grammar-token",
      )}
      data-surface={surface}
      data-g={glossKey}
      data-r={ruby}
      data-aligned={aligned ? "true" : undefined}
      aria-haspopup="dialog"
    >
      {ruby && !known?.has(glossKey) ? (
        <ruby>
          {surface}
          <rt>{ruby}</rt>
        </ruby>
      ) : (
        surface
      )}
    </button>
  );
}

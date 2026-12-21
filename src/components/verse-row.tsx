"use client";

import { Bookmark, Check, Copy, StickyNote, Trash2, X } from "lucide-react";
import {
  Fragment,
  memo,
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  type BookName,
  type CompactToken,
  type CompactVerse,
  chapterHref,
  type Gloss,
  type Translation,
  verseHash,
} from "@/lib/chapter";
import { withBasePath } from "@/lib/site";
import { HIGHLIGHT_COLORS, type HighlightColor } from "@/lib/study-export";
import { cn } from "@/lib/utils";
import { alignVerseWords } from "@/lib/word-align";

const HIGHLIGHT_SWATCH: Record<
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

export const VerseRow = memo(function VerseRow({
  book,
  chapterNumber,
  preferMeiji,
  verse,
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
  preferMeiji: boolean;
  verse: CompactVerse;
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
  const [draftNote, setDraftNote] = useState(noteText ?? "");

  useEffect(() => {
    if (!editorOpen) {
      setDraftNote(noteText ?? "");
    }
  }, [editorOpen, noteText]);

  const verseEnd = verse.end ?? verse.n;
  const verseLabel = verse.end ? `${verse.n}–${verse.end}` : String(verse.n);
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
    (event: PointerEvent<HTMLDivElement>) => {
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
        ? `${window.location.origin}${withBasePath(chapterHref(book, chapterNumber, preferMeiji))}${verseHash(verse.n)}`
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
    preferMeiji,
    showEnglish,
    translation,
    verse.n,
    verse.t,
    verseLabel,
  ]);

  return (
    <div
      id={`v${verse.n}`}
      data-verse-anchor={verse.n}
      data-verse-end={verse.end}
      data-highlight={highlightColor}
      className="verse-row parallel-grid group relative rounded-lg"
      onPointerOver={handlePointerOver}
      onPointerLeave={handlePointerLeave}
    >
      {/* Active / hover vertical accent indicator */}
      <span
        aria-hidden
        className="pointer-events-none absolute top-2 bottom-2 left-0 w-[2.5px] rounded-full bg-transparent transition-colors duration-200 group-hover:bg-primary/35 group-data-[active=true]:bg-primary"
      />

      {/* Left column: Japanese Bungo verse */}
      <div className="ja-cell flex items-start gap-2 py-2.5 pr-2 pl-2.5 transition-[padding] duration-300 sm:gap-2.5 sm:pr-3 sm:pl-3.5 md:gap-3 md:py-3 md:pl-4">
        <div className="ja-verse-mark flex min-w-6 shrink-0 flex-col items-end gap-1 sm:min-w-7">
          <button
            type="button"
            onClick={() => onJumpToVerse(verse.n, true)}
            aria-label={`Verse ${verseLabel}`}
            className="verse-mark cursor-pointer text-right text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground group-data-[active=true]:font-semibold group-data-[active=true]:text-primary"
          >
            {verseLabel}
          </button>
          <div className="print-hidden flex flex-col items-end gap-0.5">
            {onToggleBookmark && (
              <button
                type="button"
                onClick={() =>
                  onToggleBookmark(
                    verse.n,
                    plainJapaneseText(verse.t).slice(0, 48),
                  )
                }
                aria-pressed={Boolean(bookmarked)}
                aria-label={
                  bookmarked
                    ? `Remove bookmark for ${book} ${chapterNumber}:${verseLabel}`
                    : `Bookmark ${book} ${chapterNumber}:${verseLabel}`
                }
                title={bookmarked ? "Remove bookmark" : "Bookmark verse"}
                className={cn(
                  "inline-flex size-7 items-center justify-center rounded text-muted-foreground/70 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring md:size-5",
                  bookmarked
                    ? "text-primary opacity-100"
                    : "opacity-0 group-hover:opacity-100 group-data-[active=true]:opacity-100 md:group-data-[active=true]:opacity-75",
                )}
              >
                <Bookmark
                  className={cn(
                    "size-3.5 md:size-3",
                    bookmarked && "fill-current",
                  )}
                  aria-hidden
                />
              </button>
            )}
            {(onSaveNote || onSetHighlight) && (
              <button
                type="button"
                onClick={() => setEditorOpen((prev) => !prev)}
                aria-expanded={editorOpen}
                aria-label={
                  noteText || highlightColor
                    ? `Edit note or highlight for ${book} ${chapterNumber}:${verseLabel}`
                    : `Add note or highlight for ${book} ${chapterNumber}:${verseLabel}`
                }
                title={
                  noteText || highlightColor
                    ? "Edit note & highlight"
                    : "Add note or highlight"
                }
                className={cn(
                  "inline-flex size-7 items-center justify-center rounded text-muted-foreground/70 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring md:size-5",
                  noteText || highlightColor || editorOpen
                    ? "text-primary opacity-100"
                    : "opacity-0 group-hover:opacity-100 group-data-[active=true]:opacity-100 md:group-data-[active=true]:opacity-75",
                )}
              >
                <StickyNote
                  className={cn(
                    "size-3.5 md:size-3",
                    (noteText || highlightColor) && "fill-current/20",
                  )}
                  aria-hidden
                />
              </button>
            )}
            <button
              type="button"
              onClick={handleCopy}
              aria-label={
                copied
                  ? `Copied ${book} ${chapterNumber}:${verseLabel}`
                  : `Copy ${book} ${chapterNumber}:${verseLabel}`
              }
              title={copied ? "Copied" : "Copy verse and link"}
              className={cn(
                "inline-flex size-7 items-center justify-center rounded text-muted-foreground/70 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring md:size-5",
                copied
                  ? "text-primary opacity-100"
                  : "opacity-0 group-hover:opacity-100 group-data-[active=true]:opacity-100 md:group-data-[active=true]:opacity-75",
              )}
            >
              {copied ? (
                <Check className="size-3.5 md:size-3" aria-hidden />
              ) : (
                <Copy className="size-3.5 md:size-3" aria-hidden />
              )}
            </button>
          </div>
        </div>
        <p lang="ja" className="scripture min-w-0 flex-1">
          {verse.t.map((token, tokenIndex) => (
            <CompactTokenView
              key={tokenIndex}
              token={token}
              aligned={
                typeof token !== "string" &&
                Boolean(highlightedJaKeys?.has(token[1]))
              }
            />
          ))}
        </p>
      </div>

      {/* Right column: English verse */}
      <div
        lang="en"
        className="english-cell"
        aria-hidden={!showEnglish}
        inert={!showEnglish}
      >
        <div className="english-cell-clip">
          <div className="english-cell-inner pb-3 pr-2 pl-9 sm:pr-3 sm:pl-11 md:py-3 md:pr-4 md:pl-7">
            <div className="en-verse-offset border-l-2 border-border/65 pl-3.5 md:border-l-0 md:pl-0">
              <p className="scripture-en text-foreground/88">
                {englishNumbers.map((num, idx) => (
                  <span key={num}>
                    {idx > 0 ? " " : null}
                    <button
                      type="button"
                      tabIndex={showEnglish ? 0 : -1}
                      onClick={() => onJumpToVerse(num, true)}
                      aria-label={`${translation} verse ${num}`}
                      className={cn(
                        "verse-mark mr-1.5 cursor-pointer align-super text-[0.68em] font-medium text-muted-foreground transition-colors hover:text-foreground group-data-[active=true]:font-semibold group-data-[active=true]:text-primary",
                        idx === 0 && "hidden md:inline",
                      )}
                    >
                      {num}
                    </button>
                    <span>
                      {alignment
                        ? alignment.verses[idx].map((seg, segIdx) =>
                            seg.kind === "word" &&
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
                              <Fragment key={`t-${segIdx}`}>
                                {seg.text}
                              </Fragment>
                            ),
                          )
                        : englishTexts[idx]}
                    </span>
                  </span>
                ))}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Inline personal study note preview */}
      {!editorOpen && noteText && (
        <div className="print-hidden col-span-full px-3 pb-2.5 pl-9 sm:px-4 sm:pl-12">
          <button
            type="button"
            onClick={() => setEditorOpen(true)}
            className="flex w-full items-start gap-2 rounded-lg border border-border/70 bg-note-surface/60 px-3 py-2 text-left text-xs leading-relaxed text-foreground/90 transition-colors hover:border-primary/40"
          >
            <StickyNote
              aria-hidden
              className="mt-0.5 size-3.5 shrink-0 text-note"
            />
            <span className="min-w-0 flex-1 whitespace-pre-wrap">
              {noteText}
            </span>
          </button>
        </div>
      )}

      {/* Inline personal note & highlight editor */}
      {editorOpen && (
        <div className="print-hidden col-span-full px-3 pb-3 pl-9 sm:px-4 sm:pl-12">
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
                        <Trash2 aria-hidden className="size-3" />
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
    </div>
  );
});

export function CompactTokenView({
  token,
  aligned,
}: {
  token: CompactToken;
  aligned?: boolean;
}) {
  if (typeof token === "string") return token;
  const [surface, glossKey, ruby] = token;

  return (
    <button
      type="button"
      className="gloss-token"
      data-g={glossKey}
      data-r={ruby}
      data-aligned={aligned ? "true" : undefined}
      aria-haspopup="dialog"
    >
      {ruby ? (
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

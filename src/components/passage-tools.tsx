"use client";
import { useState } from "react";
import { HIGHLIGHT_SWATCH } from "@/components/verse-row";
import {
  type BookName,
  type CompactVerse,
  chapterHref,
  type Edition,
  type Translation,
} from "@/lib/chapter";
import { surface } from "@/lib/reading-tools";
import { withBasePath } from "@/lib/site";
import { HIGHLIGHT_COLORS, type HighlightColor } from "@/lib/study-export";

export function PassageTools({
  book,
  chapter,
  edition,
  verses,
  start,
  end,
  english,
  translation,
  note,
  onEnd,
  onSave,
  onHighlight,
  onClose,
}: {
  book: BookName;
  chapter: number;
  edition?: Edition["id"];
  verses: CompactVerse[];
  start: number;
  end: number;
  english: string[];
  translation: Translation;
  note?: string;
  onEnd: (n: number) => void;
  onSave: (text: string, snippet: string) => void;
  onHighlight: (
    rows: { verse: number; snippet: string }[],
    color: HighlightColor | null,
  ) => void;
  onClose: () => void;
}) {
  const [language, setLanguage] = useState("Both");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note ?? "");
  const [status, setStatus] = useState("");
  const selected = verses.filter((v) => v.n <= end && (v.end ?? v.n) >= start);
  const rows = selected.map((v) => ({
    verse: v.n,
    snippet: v.t.map(surface).join(""),
  }));
  const ref = `${book} ${chapter}:${start}${end > start ? `–${end}` : ""}`;
  const copy = async (linkOnly: boolean) => {
    const url =
      window.location.origin +
      withBasePath(chapterHref(book, chapter, edition)) +
      "#v" +
      start +
      (end > start ? `-${end}` : "");
    const lines = [ref];
    if (language !== "English") lines.push(...rows.map((v) => v.snippet));
    if (language !== "Japanese")
      lines.push(
        english
          .slice(start - 1, end)
          .map((t) => t || "[Omitted in BSB]")
          .join(" ") +
          " (" +
          translation +
          ")",
      );
    try {
      await navigator.clipboard.writeText(
        linkOnly ? url : [...lines, url].join("\n"),
      );
      setStatus(linkOnly ? "Link copied" : "Passage copied");
    } catch {
      setStatus("Clipboard unavailable");
    }
  };
  return (
    <section
      aria-label="Selected passage"
      className="print-hidden fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-40 max-h-[58dvh] w-[min(34rem,94vw)] -translate-x-1/2 space-y-2 overflow-auto rounded-xl border bg-popover p-3 text-sm shadow-lg"
    >
      <div className="flex flex-wrap items-center gap-2">
        <strong>{ref}</strong>
        <label>
          Through{" "}
          <select
            disabled={editing}
            className="rounded border bg-card p-1"
            value={end}
            onChange={(e) => onEnd(Number(e.target.value))}
          >
            {verses
              .filter((v) => v.n >= start)
              .map((v) => (
                <option key={v.n}>{v.end ?? v.n}</option>
              ))}
          </select>
        </label>
        <button type="button" className="study-chip ml-auto" onClick={onClose}>
          Done
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          className="rounded border bg-card p-1"
          aria-label="Passage language"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
        >
          {["Both", "Japanese", "English"].map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <button
          type="button"
          className="study-chip"
          onClick={() => copy(false)}
        >
          Copy text
        </button>
        <button type="button" className="study-chip" onClick={() => copy(true)}>
          Copy link
        </button>
        <button
          type="button"
          className="study-chip"
          onClick={() => {
            setDraft(note ?? "");
            setEditing(!editing);
          }}
        >
          {editing ? "Cancel" : note ? "Edit passage note" : "Add passage note"}
        </button>
      </div>
      {editing && (
        <div className="flex items-center gap-2">
          <textarea
            aria-label="Passage note"
            value={draft}
            className="min-w-0 flex-1 rounded border p-2"
            onChange={(e) => setDraft(e.target.value)}
          />
          <button
            type="button"
            className="study-chip"
            onClick={() => {
              onSave(
                draft,
                rows
                  .map((v) => v.snippet)
                  .join("")
                  .slice(0, 80),
              );
              setEditing(false);
              setStatus(draft.trim() ? "Note saved" : "Note cleared");
            }}
          >
            Save note
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        Highlight{" "}
        {HIGHLIGHT_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Highlight passage ${HIGHLIGHT_SWATCH[c].label}`}
            className={`size-6 rounded-full ${HIGHLIGHT_SWATCH[c].dotClass}`}
            onClick={() => onHighlight(rows, c)}
          />
        ))}
        <button
          className="study-chip"
          type="button"
          onClick={() => onHighlight(rows, null)}
        >
          Clear
        </button>
        <span role="status" className="text-xs">
          {status}
        </span>
      </div>
    </section>
  );
}

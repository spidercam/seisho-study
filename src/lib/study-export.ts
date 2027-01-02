import type { BookName, GlossSource } from "./chapter.ts";
import type { SrsState } from "./flashcards.ts";

export type HighlightColor = "yellow" | "green" | "blue" | "rose";

export const HIGHLIGHT_COLORS: readonly HighlightColor[] = [
  "yellow",
  "green",
  "blue",
  "rose",
];

export type SavedWord = {
  key: string;
  lemma: string;
  reading: string;
  pos: string;
  senses: string[];
  source: GlossSource;
  note: string;
  book: BookName;
  chapter: number;
  verse: number;
  savedAt: number;
  srs?: SrsState;
  context?: { sentence: string; prompt: string };
  edition?: "taisho" | "meiji" | "kougo";
};

export type VerseBookmark = {
  book: BookName;
  chapter: number;
  verse: number;
  snippet?: string;
  savedAt: number;
};

export type VerseNote = {
  end?: number;
  book: BookName;
  chapter: number;
  verse: number;
  text: string;
  snippet?: string;
  updatedAt: number;
};

export type VerseHighlight = {
  book: BookName;
  chapter: number;
  verse: number;
  color: HighlightColor;
  snippet?: string;
  savedAt: number;
};

function escapeCsvCell(value: string): string {
  const clean = value.replace(/\r?\n/g, " ");
  const safe = /^[=+\-@\t\r]/.test(clean) ? `'${clean}` : clean;
  if (/[",]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

function escapeTsvCell(value: string): string {
  return value.replace(/\t/g, " ").replace(/\r?\n/g, "<br>");
}

export function formatVocabularyCsv(words: readonly SavedWord[]): string {
  const header = [
    "Lemma",
    "Reading",
    "Part of Speech",
    "Meanings",
    "Note",
    "Reference",
    "Source",
  ].join(",");

  const rows = words.map((word) =>
    [
      word.lemma,
      word.reading,
      word.pos,
      word.senses.join("; "),
      word.note,
      `${word.book} ${word.chapter}:${word.verse}`,
      word.source,
    ]
      .map(escapeCsvCell)
      .join(","),
  );

  return [header, ...rows].join("\n");
}

/** Format saved words as a 3-column tab-separated file ready for Anki import (Front, Back, Tags). */
export function formatVocabularyAnkiTsv(words: readonly SavedWord[]): string {
  return words
    .map((word) => {
      const front =
        word.reading && word.reading !== word.lemma
          ? `${word.lemma} (${word.reading})`
          : word.lemma;
      const meanings = word.senses.join("; ");
      const details = [
        `[${word.pos}] ${meanings}`,
        word.note ? `Note: ${word.note}` : "",
        `Ref: ${word.book} ${word.chapter}:${word.verse}`,
      ]
        .filter(Boolean)
        .join("\n");
      const tag = `seisho-study ${word.book.toLowerCase().replaceAll(" ", "-")}`;
      return [
        escapeTsvCell(front),
        escapeTsvCell(details),
        escapeTsvCell(tag),
      ].join("\t");
    })
    .join("\n");
}

import { type BookName, bookNames } from "@/lib/chapter";
import type { SrsState } from "@/lib/flashcards";
import {
  parseChapterKey,
  READING_PLANS,
  type ReadingPlanId,
} from "@/lib/reading-plans";
import {
  HIGHLIGHT_COLORS,
  type HighlightColor,
  type SavedWord,
  type VerseBookmark,
  type VerseHighlight,
  type VerseNote,
} from "@/lib/study-export";

export type StudyBackupPayload = {
  version: 1;
  knownWords: string[];
  exportedAt: string;
  bookmarks: VerseBookmark[];
  savedWords: SavedWord[];
  notes: VerseNote[];
  highlights: VerseHighlight[];
  completedChapters: string[];
  activePlanId: ReadingPlanId;
};

function isValidBook(name: unknown): name is BookName {
  return (
    typeof name === "string" && (bookNames as readonly string[]).includes(name)
  );
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

function isValidColor(color: unknown): color is HighlightColor {
  return (
    typeof color === "string" &&
    (HIGHLIGHT_COLORS as readonly string[]).includes(color)
  );
}

function isValidPlanId(id: unknown): id is ReadingPlanId {
  return typeof id === "string" && READING_PLANS.some((plan) => plan.id === id);
}

function sanitizeSrs(raw: unknown): SrsState | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const s = raw as Record<string, unknown>;
  if (
    typeof s.intervalDays !== "number" ||
    typeof s.ease !== "number" ||
    typeof s.reps !== "number" ||
    typeof s.dueAt !== "number" ||
    typeof s.lastReviewedAt !== "number"
  ) {
    return undefined;
  }
  return {
    intervalDays: Math.max(0, s.intervalDays),
    ease: Math.max(1.3, s.ease),
    reps: Math.max(0, Math.floor(s.reps)),
    dueAt: s.dueAt,
    lastReviewedAt: s.lastReviewedAt,
  };
}

export function exportStudyBackup(
  data: Omit<StudyBackupPayload, "version" | "exportedAt">,
): string {
  const payload: StudyBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    ...data,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseStudyBackup(jsonText: string): StudyBackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("Invalid JSON file.");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Backup file must be a JSON object.");
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.version !== undefined && obj.version !== 1) {
    throw new Error(`Unsupported backup version: ${String(obj.version)}.`);
  }

  const bookmarks: VerseBookmark[] = Array.isArray(obj.bookmarks)
    ? obj.bookmarks
        .filter(
          (item): item is VerseBookmark =>
            typeof item === "object" &&
            item !== null &&
            isValidBook((item as VerseBookmark).book) &&
            isPositiveInt((item as VerseBookmark).chapter) &&
            isPositiveInt((item as VerseBookmark).verse),
        )
        .map((item) => ({
          book: item.book,
          chapter: item.chapter,
          verse: item.verse,
          ...(typeof item.snippet === "string"
            ? { snippet: item.snippet }
            : {}),
          savedAt: typeof item.savedAt === "number" ? item.savedAt : Date.now(),
        }))
    : [];

  const savedWords: SavedWord[] = Array.isArray(obj.savedWords)
    ? obj.savedWords
        .filter(
          (item): item is SavedWord =>
            typeof item === "object" &&
            item !== null &&
            typeof (item as SavedWord).key === "string" &&
            typeof (item as SavedWord).lemma === "string" &&
            Array.isArray((item as SavedWord).senses) &&
            isValidBook((item as SavedWord).book) &&
            isPositiveInt((item as SavedWord).chapter) &&
            isPositiveInt((item as SavedWord).verse),
        )
        .map((item) => {
          const srs = sanitizeSrs(item.srs);
          return {
            key: item.key,
            lemma: item.lemma,
            reading: typeof item.reading === "string" ? item.reading : "",
            pos: typeof item.pos === "string" ? item.pos : "",
            senses: item.senses.filter(
              (s): s is string => typeof s === "string",
            ),
            source:
              item.source === "jmdict" ||
              item.source === "jmnedict" ||
              item.source === "note"
                ? item.source
                : "jmdict",
            note: typeof item.note === "string" ? item.note : "",
            book: item.book,
            chapter: item.chapter,
            verse: item.verse,
            savedAt:
              typeof item.savedAt === "number" ? item.savedAt : Date.now(),
            ...(item.context &&
            typeof item.context.sentence === "string" &&
            typeof item.context.prompt === "string"
              ? { context: item.context }
              : {}),
            ...(["kougo", "taisho", "meiji"].includes(item.edition ?? "")
              ? { edition: item.edition }
              : {}),
            ...(srs ? { srs } : {}),
          };
        })
    : [];

  const notes: VerseNote[] = Array.isArray(obj.notes)
    ? obj.notes
        .filter(
          (item): item is VerseNote =>
            typeof item === "object" &&
            item !== null &&
            isValidBook((item as VerseNote).book) &&
            isPositiveInt((item as VerseNote).chapter) &&
            isPositiveInt((item as VerseNote).verse) &&
            typeof (item as VerseNote).text === "string" &&
            (item as VerseNote).text.trim().length > 0,
        )
        .map((item) => ({
          book: item.book,
          chapter: item.chapter,
          verse: item.verse,
          ...(isPositiveInt(item.end) && item.end > item.verse
            ? { end: item.end }
            : {}),
          text: item.text.trim(),
          ...(typeof item.snippet === "string"
            ? { snippet: item.snippet }
            : {}),
          updatedAt:
            typeof item.updatedAt === "number" ? item.updatedAt : Date.now(),
        }))
    : [];

  const highlights: VerseHighlight[] = Array.isArray(obj.highlights)
    ? obj.highlights
        .filter(
          (item): item is VerseHighlight =>
            typeof item === "object" &&
            item !== null &&
            isValidBook((item as VerseHighlight).book) &&
            isPositiveInt((item as VerseHighlight).chapter) &&
            isPositiveInt((item as VerseHighlight).verse) &&
            isValidColor((item as VerseHighlight).color),
        )
        .map((item) => ({
          book: item.book,
          chapter: item.chapter,
          verse: item.verse,
          color: item.color,
          ...(typeof item.snippet === "string"
            ? { snippet: item.snippet }
            : {}),
          savedAt: typeof item.savedAt === "number" ? item.savedAt : Date.now(),
        }))
    : [];

  const completedChapters: string[] = Array.isArray(obj.completedChapters)
    ? Array.from(
        new Set(
          obj.completedChapters.filter(
            (item): item is string =>
              typeof item === "string" && parseChapterKey(item) !== null,
          ),
        ),
      )
    : [];

  const activePlanId: ReadingPlanId = isValidPlanId(obj.activePlanId)
    ? obj.activePlanId
    : "john";

  return {
    version: 1,
    exportedAt:
      typeof obj.exportedAt === "string"
        ? obj.exportedAt
        : new Date().toISOString(),
    knownWords: Array.isArray(obj.knownWords)
      ? obj.knownWords.filter((w) => typeof w === "string")
      : [],
    bookmarks,
    savedWords,
    notes,
    highlights,
    completedChapters,
    activePlanId,
  };
}

function verseKey(item: {
  end?: number;
  book: BookName;
  chapter: number;
  verse: number;
}) {
  return `${item.book}:${item.chapter}:${item.verse}:${item.end ?? ""}`;
}

export function mergeStudyBackup(
  current: Omit<StudyBackupPayload, "version" | "exportedAt">,
  incoming: StudyBackupPayload,
  mode: "merge" | "replace",
): Omit<StudyBackupPayload, "version" | "exportedAt"> {
  if (mode === "replace") {
    return {
      knownWords: incoming.knownWords,
      bookmarks: incoming.bookmarks,
      savedWords: incoming.savedWords,
      notes: incoming.notes,
      highlights: incoming.highlights,
      completedChapters: incoming.completedChapters,
      activePlanId: incoming.activePlanId,
    };
  }

  const bookmarkMap = new Map<string, VerseBookmark>();
  for (const b of current.bookmarks) bookmarkMap.set(verseKey(b), b);
  for (const b of incoming.bookmarks) {
    const prev = bookmarkMap.get(verseKey(b));
    if (!prev || b.savedAt > prev.savedAt) bookmarkMap.set(verseKey(b), b);
  }

  const wordMap = new Map<string, SavedWord>();
  for (const w of current.savedWords) wordMap.set(w.key, w);
  for (const w of incoming.savedWords) {
    const prev = wordMap.get(w.key);
    if (!prev) {
      wordMap.set(w.key, w);
    } else {
      const prevReviewed = prev.srs?.lastReviewedAt ?? prev.savedAt;
      const nextReviewed = w.srs?.lastReviewedAt ?? w.savedAt;
      if (nextReviewed > prevReviewed) wordMap.set(w.key, w);
    }
  }

  const noteMap = new Map<string, VerseNote>();
  for (const n of current.notes) noteMap.set(verseKey(n), n);
  for (const n of incoming.notes) {
    const prev = noteMap.get(verseKey(n));
    if (!prev || n.updatedAt > prev.updatedAt) noteMap.set(verseKey(n), n);
  }

  const highlightMap = new Map<string, VerseHighlight>();
  for (const h of current.highlights) highlightMap.set(verseKey(h), h);
  for (const h of incoming.highlights) {
    const prev = highlightMap.get(verseKey(h));
    if (!prev || h.savedAt > prev.savedAt) highlightMap.set(verseKey(h), h);
  }

  const completedChapters = Array.from(
    new Set([...current.completedChapters, ...incoming.completedChapters]),
  );

  return {
    knownWords: [...new Set([...current.knownWords, ...incoming.knownWords])],
    bookmarks: [...bookmarkMap.values()].sort((a, b) => b.savedAt - a.savedAt),
    savedWords: [...wordMap.values()].sort((a, b) => b.savedAt - a.savedAt),
    notes: [...noteMap.values()].sort((a, b) => b.updatedAt - a.updatedAt),
    highlights: [...highlightMap.values()].sort(
      (a, b) => b.savedAt - a.savedAt,
    ),
    completedChapters,
    activePlanId: current.activePlanId || incoming.activePlanId,
  };
}

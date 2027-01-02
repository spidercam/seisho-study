"use client";

import { useCallback, useEffect, useState } from "react";
import { type BookName, bookNames, type Gloss } from "@/lib/chapter";
import { reviewCard, type SrsRating } from "@/lib/flashcards";
import {
  chapterKey,
  parseChapterKey,
  READING_PLANS,
  type ReadingPlanId,
} from "@/lib/reading-plans";
import {
  exportStudyBackup,
  mergeStudyBackup,
  parseStudyBackup,
} from "@/lib/study-backup";
import {
  HIGHLIGHT_COLORS,
  type HighlightColor,
  type SavedWord,
  type VerseBookmark,
  type VerseHighlight,
  type VerseNote,
} from "@/lib/study-export";

export type {
  HighlightColor,
  ReadingPlanId,
  SavedWord,
  VerseBookmark,
  VerseHighlight,
  VerseNote,
};

const BOOKMARKS_KEY = "seisho-study-bookmarks-v1";
const KNOWN_KEY = "seisho-known-words-v1";
function readKnown() {
  try {
    const words = JSON.parse(localStorage.getItem(KNOWN_KEY) ?? "[]");
    if (Array.isArray(words))
      return words.filter((w): w is string => typeof w === "string");
  } catch {}
  return [];
}
const VOCAB_KEY = "seisho-study-vocab-v1";
const NOTES_KEY = "seisho-study-notes-v1";
const HIGHLIGHTS_KEY = "seisho-study-highlights-v1";
const PROGRESS_KEY = "seisho-study-progress-v1";
const PLAN_KEY = "seisho-study-plan-v1";

type StudyStorageKey =
  | typeof KNOWN_KEY
  | typeof BOOKMARKS_KEY
  | typeof VOCAB_KEY
  | typeof NOTES_KEY
  | typeof HIGHLIGHTS_KEY
  | typeof PROGRESS_KEY
  | typeof PLAN_KEY;

const ALL_STUDY_KEYS: ReadonlySet<StudyStorageKey> = new Set<StudyStorageKey>([
  KNOWN_KEY,
  BOOKMARKS_KEY,
  VOCAB_KEY,
  NOTES_KEY,
  HIGHLIGHTS_KEY,
  PROGRESS_KEY,
  PLAN_KEY,
]);

const listeners = new Set<
  (changedKeys: readonly StudyStorageKey[] | null) => void
>();

function notifyListeners(changedKeys: readonly StudyStorageKey[] | null) {
  for (const listener of listeners) listener(changedKeys);
}

function isValidBook(name: unknown): name is BookName {
  return (
    typeof name === "string" && (bookNames as readonly string[]).includes(name)
  );
}

function isValidColor(color: unknown): color is HighlightColor {
  return (
    typeof color === "string" &&
    (HIGHLIGHT_COLORS as readonly string[]).includes(color)
  );
}

function bookmarkId(book: BookName, chapter: number, verse: number): string {
  return `${book}:${chapter}:${verse}`;
}

export function readBookmarks(): VerseBookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is VerseBookmark =>
        typeof item === "object" &&
        item !== null &&
        isValidBook((item as VerseBookmark).book) &&
        Number.isInteger((item as VerseBookmark).chapter) &&
        (item as VerseBookmark).chapter >= 1 &&
        Number.isInteger((item as VerseBookmark).verse) &&
        (item as VerseBookmark).verse >= 1,
    );
  } catch {
    return [];
  }
}

export function readSavedWords(): SavedWord[] {
  try {
    const raw = localStorage.getItem(VOCAB_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedWord =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as SavedWord).key === "string" &&
        typeof (item as SavedWord).lemma === "string" &&
        Array.isArray((item as SavedWord).senses) &&
        isValidBook((item as SavedWord).book),
    );
  } catch {
    return [];
  }
}

function readNotes(): VerseNote[] {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is VerseNote =>
        typeof item === "object" &&
        item !== null &&
        isValidBook((item as VerseNote).book) &&
        Number.isInteger((item as VerseNote).chapter) &&
        (item as VerseNote).chapter >= 1 &&
        Number.isInteger((item as VerseNote).verse) &&
        (item as VerseNote).verse >= 1 &&
        typeof (item as VerseNote).text === "string" &&
        (item as VerseNote).text.trim().length > 0,
    );
  } catch {
    return [];
  }
}

function readHighlights(): VerseHighlight[] {
  try {
    const raw = localStorage.getItem(HIGHLIGHTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is VerseHighlight =>
        typeof item === "object" &&
        item !== null &&
        isValidBook((item as VerseHighlight).book) &&
        Number.isInteger((item as VerseHighlight).chapter) &&
        (item as VerseHighlight).chapter >= 1 &&
        Number.isInteger((item as VerseHighlight).verse) &&
        (item as VerseHighlight).verse >= 1 &&
        isValidColor((item as VerseHighlight).color),
    );
  } catch {
    return [];
  }
}

export function readCompletedChapters(): string[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed.filter(
          (item): item is string =>
            typeof item === "string" && parseChapterKey(item) !== null,
        ),
      ),
    );
  } catch {
    return [];
  }
}

export function readActivePlanId(): ReadingPlanId {
  try {
    const raw = localStorage.getItem(PLAN_KEY);
    if (raw && READING_PLANS.some((plan) => plan.id === raw)) {
      return raw as ReadingPlanId;
    }
    return "john";
  } catch {
    return "john";
  }
}

function writeStorage(key: StudyStorageKey, value: unknown) {
  try {
    localStorage.setItem(
      key,
      typeof value === "string" ? value : JSON.stringify(value),
    );
  } catch {
    // Storage unavailable
  }
  notifyListeners([key]);
}

export function useStudyLibrary() {
  const [known, setKnown] = useState(new Set<string>());
  const toggleKnown = useCallback((word: string) => {
    const next = new Set(readKnown());
    if (next.has(word)) next.delete(word);
    else next.add(word);
    writeStorage(KNOWN_KEY, [...next]);
  }, []);
  const [bookmarks, setBookmarks] = useState<VerseBookmark[]>([]);
  const [savedWords, setSavedWords] = useState<SavedWord[]>([]);
  const [notes, setNotes] = useState<VerseNote[]>([]);
  const [highlights, setHighlights] = useState<VerseHighlight[]>([]);
  const [completedChapters, setCompletedChapters] = useState<string[]>([]);
  const [activePlanId, setActivePlanIdState] = useState<ReadingPlanId>("john");

  useEffect(() => {
    const syncKeys = (changedKeys: readonly StudyStorageKey[] | null) => {
      const shouldSync = (key: StudyStorageKey) =>
        changedKeys === null || changedKeys.includes(key);
      if (shouldSync(KNOWN_KEY)) setKnown(new Set(readKnown()));
      if (shouldSync(BOOKMARKS_KEY)) setBookmarks(readBookmarks());
      if (shouldSync(VOCAB_KEY)) setSavedWords(readSavedWords());
      if (shouldSync(NOTES_KEY)) setNotes(readNotes());
      if (shouldSync(HIGHLIGHTS_KEY)) setHighlights(readHighlights());
      if (shouldSync(PROGRESS_KEY))
        setCompletedChapters(readCompletedChapters());
      if (shouldSync(PLAN_KEY)) setActivePlanIdState(readActivePlanId());
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === null) {
        syncKeys(null);
        return;
      }
      if (ALL_STUDY_KEYS.has(event.key as StudyStorageKey)) {
        syncKeys([event.key as StudyStorageKey]);
      }
    };
    syncKeys(null);
    listeners.add(syncKeys);
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(syncKeys);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const toggleBookmark = useCallback(
    (entry: Omit<VerseBookmark, "savedAt">) => {
      const current = readBookmarks();
      const targetId = bookmarkId(entry.book, entry.chapter, entry.verse);
      const exists = current.some(
        (item) => bookmarkId(item.book, item.chapter, item.verse) === targetId,
      );
      const next = exists
        ? current.filter(
            (item) =>
              bookmarkId(item.book, item.chapter, item.verse) !== targetId,
          )
        : [{ ...entry, savedAt: Date.now() }, ...current];
      writeStorage(BOOKMARKS_KEY, next);
    },
    [],
  );

  const removeBookmark = useCallback(
    (book: BookName, chapter: number, verse: number) => {
      const targetId = bookmarkId(book, chapter, verse);
      const next = readBookmarks().filter(
        (item) => bookmarkId(item.book, item.chapter, item.verse) !== targetId,
      );
      writeStorage(BOOKMARKS_KEY, next);
    },
    [],
  );

  const toggleSavedWord = useCallback(
    (
      key: string,
      gloss: Gloss,
      context: Pick<
        SavedWord,
        "book" | "chapter" | "verse" | "context" | "edition"
      >,
    ) => {
      const current = readSavedWords();
      const exists = current.some((word) => word.key === key);
      const next = exists
        ? current.filter((word) => word.key !== key)
        : [
            {
              key,
              lemma: gloss.lemma,
              reading: gloss.reading,
              pos: gloss.pos,
              senses: gloss.senses,
              source: gloss.source,
              note: gloss.note,
              context: context.context,
              edition: context.edition,
              book: context.book,
              chapter: context.chapter,
              verse: context.verse,
              savedAt: Date.now(),
            },
            ...current,
          ];
      writeStorage(VOCAB_KEY, next);
    },
    [],
  );

  const removeSavedWord = useCallback((key: string) => {
    const next = readSavedWords().filter((word) => word.key !== key);
    writeStorage(VOCAB_KEY, next);
  }, []);

  const reviewSavedWord = useCallback((key: string, rating: SrsRating) => {
    const now = Date.now();
    const next = readSavedWords().map((word) =>
      word.key === key
        ? { ...word, srs: reviewCard(word.srs, rating, now) }
        : word,
    );
    writeStorage(VOCAB_KEY, next);
  }, []);

  const saveNote = useCallback(
    (entry: {
      book: BookName;
      chapter: number;
      verse: number;
      text: string;
      end?: number;
      snippet?: string;
    }) => {
      const trimmed = entry.text.trim();
      const targetId = bookmarkId(entry.book, entry.chapter, entry.verse);
      const others = readNotes().filter(
        (item) =>
          bookmarkId(item.book, item.chapter, item.verse) !== targetId ||
          item.end !== entry.end,
      );
      if (!trimmed) {
        writeStorage(NOTES_KEY, others);
        return;
      }
      const next: VerseNote[] = [
        {
          book: entry.book,
          chapter: entry.chapter,
          verse: entry.verse,
          end: entry.end,
          text: trimmed,
          ...(entry.snippet ? { snippet: entry.snippet } : {}),
          updatedAt: Date.now(),
        },
        ...others,
      ];
      writeStorage(NOTES_KEY, next);
    },
    [],
  );

  const deleteNote = useCallback(
    (book: BookName, chapter: number, verse: number, end?: number) => {
      const targetId = bookmarkId(book, chapter, verse);
      const next = readNotes().filter(
        (item) =>
          bookmarkId(item.book, item.chapter, item.verse) !== targetId ||
          item.end !== end,
      );
      writeStorage(NOTES_KEY, next);
    },
    [],
  );

  const highlightRange = useCallback(
    (
      book: BookName,
      chapter: number,
      verses: { verse: number; snippet: string }[],
      color: HighlightColor | null,
    ) => {
      const selected = new Set(verses.map((v) => v.verse));
      const rest = readHighlights().filter(
        (v) =>
          v.book !== book || v.chapter !== chapter || !selected.has(v.verse),
      );
      writeStorage(
        HIGHLIGHTS_KEY,
        color
          ? [
              ...verses.map((v) => ({
                ...v,
                book,
                chapter,
                color,
                savedAt: Date.now(),
              })),
              ...rest,
            ]
          : rest,
      );
    },
    [],
  );
  const setHighlight = useCallback(
    (entry: {
      book: BookName;
      chapter: number;
      verse: number;
      color: HighlightColor | null;
      snippet?: string;
    }) => {
      const targetId = bookmarkId(entry.book, entry.chapter, entry.verse);
      const others = readHighlights().filter(
        (item) => bookmarkId(item.book, item.chapter, item.verse) !== targetId,
      );
      if (!entry.color) {
        writeStorage(HIGHLIGHTS_KEY, others);
        return;
      }
      const next: VerseHighlight[] = [
        {
          book: entry.book,
          chapter: entry.chapter,
          verse: entry.verse,
          color: entry.color,
          ...(entry.snippet ? { snippet: entry.snippet } : {}),
          savedAt: Date.now(),
        },
        ...others,
      ];
      writeStorage(HIGHLIGHTS_KEY, next);
    },
    [],
  );

  const toggleChapterComplete = useCallback(
    (book: BookName, chapter: number) => {
      const key = chapterKey(book, chapter);
      const current = readCompletedChapters();
      const exists = current.includes(key);
      const next = exists
        ? current.filter((item) => item !== key)
        : [key, ...current];
      writeStorage(PROGRESS_KEY, next);
    },
    [],
  );

  const setActivePlan = useCallback((planId: ReadingPlanId) => {
    writeStorage(PLAN_KEY, planId);
  }, []);

  const exportBackupJson = useCallback(() => {
    return exportStudyBackup({
      knownWords: readKnown(),
      bookmarks: readBookmarks(),
      savedWords: readSavedWords(),
      notes: readNotes(),
      highlights: readHighlights(),
      completedChapters: readCompletedChapters(),
      activePlanId: readActivePlanId(),
    });
  }, []);

  const importBackupJson = useCallback(
    (jsonText: string, mode: "merge" | "replace") => {
      const incoming = parseStudyBackup(jsonText);
      const merged = mergeStudyBackup(
        {
          knownWords: readKnown(),
          bookmarks: readBookmarks(),
          savedWords: readSavedWords(),
          notes: readNotes(),
          highlights: readHighlights(),
          completedChapters: readCompletedChapters(),
          activePlanId: readActivePlanId(),
        },
        incoming,
        mode,
      );
      try {
        localStorage.setItem(KNOWN_KEY, JSON.stringify(merged.knownWords));
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(merged.bookmarks));
        localStorage.setItem(VOCAB_KEY, JSON.stringify(merged.savedWords));
        localStorage.setItem(NOTES_KEY, JSON.stringify(merged.notes));
        localStorage.setItem(HIGHLIGHTS_KEY, JSON.stringify(merged.highlights));
        localStorage.setItem(
          PROGRESS_KEY,
          JSON.stringify(merged.completedChapters),
        );
        localStorage.setItem(PLAN_KEY, merged.activePlanId);
      } catch {
        // Storage unavailable
      }
      notifyListeners(null);
      return {
        bookmarks: merged.bookmarks.length,
        savedWords: merged.savedWords.length,
        notes: merged.notes.length,
        highlights: merged.highlights.length,
        completedChapters: merged.completedChapters.length,
      };
    },
    [],
  );

  return {
    known,
    toggleKnown,
    bookmarks,
    savedWords,
    notes,
    highlights,
    completedChapters,
    activePlanId,
    toggleBookmark,
    removeBookmark,
    toggleSavedWord,
    removeSavedWord,
    reviewSavedWord,
    saveNote,
    deleteNote,
    highlightRange,
    setHighlight,
    toggleChapterComplete,
    setActivePlan,
    exportBackupJson,
    importBackupJson,
  };
}

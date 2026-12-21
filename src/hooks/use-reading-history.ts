"use client";

import { useEffect } from "react";
import { type BookName, bookNames } from "@/lib/chapter";

const HISTORY_KEY = "seisho-study-recent-passages";
const MAX_HISTORY = 5;

export type RecentPassage = {
  book: BookName;
  chapter: number;
  verse: number;
};

function isValidBook(name: unknown): name is BookName {
  return (
    typeof name === "string" && (bookNames as readonly string[]).includes(name)
  );
}

export function readRecentPassages(): RecentPassage[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RecentPassage =>
        typeof item === "object" &&
        item !== null &&
        isValidBook((item as RecentPassage).book) &&
        Number.isInteger((item as RecentPassage).chapter) &&
        (item as RecentPassage).chapter >= 1 &&
        Number.isInteger((item as RecentPassage).verse) &&
        (item as RecentPassage).verse >= 1,
    );
  } catch {
    return [];
  }
}

function recordRecentPassage(passage: RecentPassage): void {
  try {
    const existing = readRecentPassages().filter(
      (item) =>
        !(item.book === passage.book && item.chapter === passage.chapter),
    );
    const next = [passage, ...existing].slice(0, MAX_HISTORY);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable
  }
}

export function useReadingHistory({
  book,
  chapterNumber,
  getActiveVerse,
}: {
  book: BookName;
  chapterNumber: number;
  getActiveVerse: () => number;
}) {
  useEffect(() => {
    const save = () => {
      recordRecentPassage({
        book,
        chapter: chapterNumber,
        verse: Math.max(1, getActiveVerse()),
      });
    };

    const timer = window.setTimeout(save, 1200);
    window.addEventListener("pagehide", save);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [book, chapterNumber, getActiveVerse]);
}

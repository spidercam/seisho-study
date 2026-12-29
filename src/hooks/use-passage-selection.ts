"use client";

import { useCallback, useMemo, useState } from "react";
import { type CompactEdition, verseHash } from "@/lib/chapter";

export type PassageRange = { start: number; end: number };

export function usePassageSelection(edition: CompactEdition) {
  const [range, setRange] = useState<PassageRange | null>(null);

  const startRange = useCallback((start: number, end = start) => {
    setRange({ start, end });
  }, []);

  const clearRange = useCallback(() => {
    setRange(null);
  }, []);

  const selectedRange = useMemo<PassageRange | null>(() => {
    if (!range) return null;
    const matches = edition.paragraphs
      .flat()
      .filter((v) => v.n <= range.end && (v.end ?? v.n) >= range.start);
    const last = matches.at(-1);
    return last ? { start: matches[0].n, end: last.end ?? last.n } : null;
  }, [range, edition]);

  const setRangeEnd = useCallback(
    (end: number) => {
      if (!selectedRange) return;
      setRange({ ...selectedRange, end });
    },
    [selectedRange],
  );

  const closeRange = useCallback(() => {
    if (!selectedRange) return;
    setRange(null);
    if (location.hash.includes("-")) {
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search + verseHash(selectedRange.start),
      );
    }
  }, [selectedRange]);

  return {
    setRange,
    startRange,
    clearRange,
    selectedRange,
    setRangeEnd,
    closeRange,
  };
}

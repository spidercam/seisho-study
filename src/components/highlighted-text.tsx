"use client";

import type * as React from "react";
import { normalizeForHighlight } from "@/lib/chapter";

export function HighlightedText({
  text,
  terms,
}: {
  text: string;
  terms: string[];
}) {
  if (terms.length === 0) return text;
  const normalized = normalizeForHighlight(text);
  const needles = terms
    .map((term) => normalizeForHighlight(term))
    .filter(Boolean);
  if (needles.length === 0) return text;

  const findNext = (
    haystack: string,
    from: number,
  ): { idx: number; len: number } | null => {
    let bestIdx = -1;
    let bestLen = 0;
    for (const needle of needles) {
      const idx = haystack.indexOf(needle, from);
      if (
        idx !== -1 &&
        (bestIdx === -1 ||
          idx < bestIdx ||
          (idx === bestIdx && needle.length > bestLen))
      ) {
        bestIdx = idx;
        bestLen = needle.length;
      }
    }
    return bestIdx === -1 ? null : { idx: bestIdx, len: bestLen };
  };

  const firstMatch = findNext(normalized, 0);
  if (!firstMatch) return text;

  // If the first match is deep into a long verse, excerpt around it so
  // line-clamp-2 never clips the matched phrase out of view.
  const WINDOW_BEFORE = 36;
  let displayText = text;
  let displayNorm = normalized;
  let prefix = "";
  if (firstMatch.idx > 72) {
    const start = Math.max(0, firstMatch.idx - WINDOW_BEFORE);
    displayText = text.slice(start);
    displayNorm = normalized.slice(start);
    prefix = "…";
  }

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  let match = findNext(displayNorm, cursor);
  let key = 0;

  while (match) {
    if (match.idx > cursor) {
      parts.push(displayText.slice(cursor, match.idx));
    }
    parts.push(
      <mark
        key={key++}
        className="rounded-xs bg-secondary px-0.5 text-secondary-foreground"
      >
        {displayText.slice(match.idx, match.idx + match.len)}
      </mark>,
    );
    cursor = match.idx + match.len;
    match = findNext(displayNorm, cursor);
  }
  if (cursor < displayText.length) {
    parts.push(displayText.slice(cursor));
  }

  return (
    <>
      {prefix}
      {parts}
    </>
  );
}

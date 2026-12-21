export type SrsRating = "again" | "hard" | "good" | "easy";

export type SrsState = {
  intervalDays: number;
  ease: number;
  reps: number;
  dueAt: number;
  lastReviewedAt: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const TEN_MIN_MS = 10 * 60 * 1000;
const DEFAULT_EASE = 2.5;
const MIN_EASE = 1.3;

export function isCardDue(
  srs: SrsState | undefined,
  now: number = Date.now(),
): boolean {
  if (!srs) return true;
  return srs.dueAt <= now;
}

export function reviewCard(
  current: SrsState | undefined,
  rating: SrsRating,
  now: number = Date.now(),
): SrsState {
  const prevEase = current?.ease ?? DEFAULT_EASE;
  const prevReps = current?.reps ?? 0;
  const prevInterval = current?.intervalDays ?? 0;

  if (rating === "again") {
    return {
      intervalDays: 0,
      ease: Math.max(MIN_EASE, Number((prevEase - 0.2).toFixed(2))),
      reps: 0,
      dueAt: now + TEN_MIN_MS,
      lastReviewedAt: now,
    };
  }

  let intervalDays: number;
  let ease = prevEase;

  if (rating === "hard") {
    ease = Math.max(MIN_EASE, Number((prevEase - 0.15).toFixed(2)));
    if (prevReps === 0) {
      intervalDays = 1;
    } else {
      intervalDays = Math.max(1, Math.round(prevInterval * 1.2));
    }
  } else if (rating === "good") {
    if (prevReps === 0) {
      intervalDays = 1;
    } else if (prevReps === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.max(1, Math.round(prevInterval * prevEase));
    }
  } else {
    // easy
    ease = Number((prevEase + 0.15).toFixed(2));
    if (prevReps === 0) {
      intervalDays = 4;
    } else if (prevReps === 1) {
      intervalDays = 10;
    } else {
      intervalDays = Math.max(1, Math.round(prevInterval * prevEase * 1.3));
    }
  }

  return {
    intervalDays,
    ease,
    reps: prevReps + 1,
    dueAt: now + intervalDays * DAY_MS,
    lastReviewedAt: now,
  };
}

export function formatInterval(intervalDays: number): string {
  if (intervalDays <= 0) return "10m";
  if (intervalDays === 1) return "1d";
  if (intervalDays < 30) return `${intervalDays}d`;
  const months = Math.round(intervalDays / 30);
  if (months < 12) return `${months}mo`;
  const years = (intervalDays / 365).toFixed(1).replace(/\.0$/, "");
  return `${years}y`;
}

export function previewIntervals(
  current: SrsState | undefined,
  now: number = Date.now(),
): Record<SrsRating, string> {
  return {
    again: formatInterval(reviewCard(current, "again", now).intervalDays),
    hard: formatInterval(reviewCard(current, "hard", now).intervalDays),
    good: formatInterval(reviewCard(current, "good", now).intervalDays),
    easy: formatInterval(reviewCard(current, "easy", now).intervalDays),
  };
}

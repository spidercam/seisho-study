import { type BookName, bookNames, testaments } from "@/lib/chapter";

export type ReadingPlanId =
  "john" | "gospels" | "nt" | "wisdom" | "whole-bible";

export type ReadingPlan = {
  id: ReadingPlanId;
  name: string;
  description: string;
  books: readonly BookName[];
};

export type ChapterRef = {
  book: BookName;
  chapter: number;
};

export const READING_PLANS: readonly ReadingPlan[] = [
  {
    id: "john",
    name: "Gospel of John",
    description: "21 chapters · Ideal starter with furigana & glosses",
    books: ["John"],
  },
  {
    id: "gospels",
    name: "Four Gospels",
    description: "89 chapters · Matthew, Mark, Luke, and John",
    books: ["Matthew", "Mark", "Luke", "John"],
  },
  {
    id: "nt",
    name: "New Testament",
    description: "260 chapters · Complete Taishō & Meiji NT",
    books: testaments[1].books,
  },
  {
    id: "wisdom",
    name: "Psalms & Proverbs",
    description: "181 chapters · Classical Meiji poetry & wisdom",
    books: ["Psalms", "Proverbs"],
  },
  {
    id: "whole-bible",
    name: "Whole Bible",
    description: "1,189 chapters · All 66 books",
    books: bookNames,
  },
];

export function chapterKey(book: BookName, chapter: number): string {
  return `${book}:${chapter}`;
}

export function parseChapterKey(key: string): ChapterRef | null {
  const idx = key.lastIndexOf(":");
  if (idx <= 0) return null;
  const book = key.slice(0, idx) as BookName;
  const chapter = Number(key.slice(idx + 1));
  if (
    !(bookNames as readonly string[]).includes(book) ||
    !Number.isInteger(chapter) ||
    chapter < 1
  ) {
    return null;
  }
  return { book, chapter };
}

export function getReadingPlan(id: ReadingPlanId): ReadingPlan {
  return READING_PLANS.find((plan) => plan.id === id) ?? READING_PLANS[0];
}

export function getPlanChapters(
  plan: ReadingPlan,
  verseCounts: Record<BookName, number[]>,
): ChapterRef[] {
  const chapters: ChapterRef[] = [];
  for (const book of plan.books) {
    const count = verseCounts[book]?.length ?? 0;
    for (let ch = 1; ch <= count; ch++) {
      chapters.push({ book, chapter: ch });
    }
  }
  return chapters;
}

export function computePlanProgress(
  plan: ReadingPlan,
  completedSet: ReadonlySet<string>,
  verseCounts: Record<BookName, number[]>,
): {
  completed: number;
  total: number;
  percent: number;
  nextChapter: ChapterRef | null;
} {
  const chapters = getPlanChapters(plan, verseCounts);
  let completed = 0;
  let nextChapter: ChapterRef | null = null;
  for (const ref of chapters) {
    if (completedSet.has(chapterKey(ref.book, ref.chapter))) {
      completed++;
    } else if (!nextChapter) {
      nextChapter = ref;
    }
  }
  const total = chapters.length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { completed, total, percent, nextChapter };
}

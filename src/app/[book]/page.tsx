import { notFound } from "next/navigation";
import { bookMetadata, renderBook } from "@/components/book-page";
import { chapterMetadata, renderChapter } from "@/components/chapter-page";
import { getChapterNumbers } from "@/lib/book";
import { type BookName, bookNames, bookSlug } from "@/lib/chapter";

// Serves both the 66 book landing pages (/[book]/) and John's original numeric
// chapter URLs (/1/ .. /21/). None of the 66 book slugs are purely numeric.
export const dynamicParams = false;

export function generateStaticParams() {
  const johnChapters = getChapterNumbers("John").map((number) => ({
    book: String(number),
  }));
  const bookPages = bookNames.map((book) => ({
    book: bookSlug(book),
  }));
  return [...johnChapters, ...bookPages];
}

type Props = { params: Promise<{ book: string }> };

function resolveBookSlug(slug: string): BookName | undefined {
  return bookNames.find((book) => bookSlug(book) === slug);
}

export async function generateMetadata({ params }: Props) {
  const { book: param } = await params;
  if (/^\d+$/.test(param)) {
    return chapterMetadata("John", param);
  }
  const resolved = resolveBookSlug(param) ?? notFound();
  return bookMetadata(resolved);
}

export default async function BookOrJohnChapterPage({ params }: Props) {
  const { book: param } = await params;
  if (/^\d+$/.test(param)) {
    return renderChapter("John", param);
  }
  const resolved = resolveBookSlug(param) ?? notFound();
  return renderBook(resolved);
}

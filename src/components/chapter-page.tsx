import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Reader } from "@/components/reader";
import { getChapterPageData, getJapaneseBookTitle } from "@/lib/book";
import {
  type BookName,
  bookPath,
  bookTitle,
  chapterPath,
  meijiBookNames,
  testamentFor,
  testaments,
} from "@/lib/chapter";
import {
  buildMetadata,
  CREATOR_PERSON,
  JsonLd,
  OG_IMAGE,
  SITE_NAME,
} from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export function chapterMetadata(book: BookName, chapter: string): Metadata {
  const jaBook = getJapaneseBookTitle(book);
  const meijiBook = meijiBookNames[book];
  const isNewTestament = testamentFor(book) === testaments[1];
  const canonical = chapterPath(book, Number(chapter));

  const jaLabel = jaBook ? ` (${jaBook} ${chapter}章)` : "";
  const editionsNote = isNewTestament
    ? "Taishō 1917 & Meiji 1880"
    : "Meiji 1887";
  const studyAidsNote = isNewTestament
    ? "with furigana and dictionary glosses"
    : "with dictionary glosses";
  const title = `${book} ${chapter}${jaLabel} — Classical Japanese & English Bible | ${SITE_NAME}`;
  const description = `Read ${bookTitle(book)} ${chapter}${jaBook ? ` (${jaBook} 第${chapter}章)` : ""} in the classical Japanese Bible (${editionsNote}) verse by verse alongside the KJV or BSB ${studyAidsNote}.`;

  return buildMetadata({
    title,
    description,
    canonical,
    type: "article",
    keywords: [
      `${book} ${chapter}`,
      bookTitle(book),
      ...(jaBook ? [`${jaBook} ${chapter}章`, jaBook] : []),
      ...(meijiBook && meijiBook !== jaBook ? [meijiBook] : []),
      "classical Japanese Bible",
      "文語訳聖書",
      "Japanese English Bible",
    ],
  });
}

export function renderChapter(book: BookName, chapter: string) {
  const data = getChapterPageData(book, Number(chapter));
  if (!data) notFound();

  const canonical = chapterPath(book, data.chapterNumber);
  const fullUrl = `${SITE_URL}${canonical}`;
  const jaBook = data.edition.book;
  const bookUrl = `${SITE_URL}${bookPath(book)}`;
  const graph: Record<string, unknown>[] = [];

  graph.push(
    {
      "@type": "Article",
      headline: `${bookTitle(book)} ${data.chapterNumber}${jaBook ? ` (${jaBook} ${data.chapterNumber}章)` : ""}`,
      alternativeHeadline: jaBook
        ? `${jaBook} 第${data.chapterNumber}章`
        : undefined,
      description: `Read ${bookTitle(book)} ${data.chapterNumber} in the classical Japanese Bible alongside the King James Version or Berean Standard Bible.`,
      url: fullUrl,
      mainEntityOfPage: fullUrl,
      image: OG_IMAGE.url,
      inLanguage: ["ja", "en"],
      author: CREATOR_PERSON,
      creator: CREATOR_PERSON,
      isPartOf: {
        "@type": "Book",
        name: bookTitle(book),
        alternateName: jaBook || undefined,
        url: bookUrl,
      },
      publisher: {
        "@type": "Organization",
        name: SITE_NAME,
        url: `${SITE_URL}/`,
      },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: SITE_NAME,
          item: `${SITE_URL}/`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Books of the Bible",
          item: `${SITE_URL}/books/`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: bookTitle(book),
          item: bookUrl,
        },
        {
          "@type": "ListItem",
          position: 4,
          name: `Chapter ${data.chapterNumber}`,
          item: fullUrl,
        },
      ],
    },
  );

  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@graph": graph }} />
      <Reader data={data} />
    </>
  );
}

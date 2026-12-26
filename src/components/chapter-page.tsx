import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Reader } from "@/components/reader";
import { getChapterPageData, getJapaneseBookTitle } from "@/lib/book";
import {
  type BookName,
  bookPath,
  bookTitle,
  type ChapterPageData,
  chapterPath,
  meijiBookNames,
  modernJapaneseBookNames,
  testamentFor,
  testaments,
} from "@/lib/chapter";
import {
  buildMetadata,
  CREATOR_PERSON,
  JsonLd,
  OG_IMAGE,
  SITE_MODIFIED,
  SITE_NAME,
} from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

function truncateExcerpt(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  // For English text with spaces, avoid cutting mid-word
  const lastSpace = sliced.lastIndexOf(" ");
  if (lastSpace > maxLen * 0.6) {
    return `${sliced.slice(0, lastSpace)}…`;
  }
  return `${sliced}…`;
}

function firstVerseExcerpts(data: ChapterPageData | undefined): {
  ja: string;
  en: string;
} {
  if (!data) return { ja: "", en: "" };
  const firstJaVerse = data.edition.paragraphs[0]?.[0];
  const jaText = firstJaVerse
    ? firstJaVerse.t
        .map((token) => (typeof token === "string" ? token : token[0]))
        .join("")
    : "";
  const enText = data.kjv[0] ?? "";
  return {
    ja: jaText ? truncateExcerpt(jaText, 32) : "",
    en: enText ? truncateExcerpt(enText, 64) : "",
  };
}

export function chapterMetadata(book: BookName, chapter: string): Metadata {
  const chapterNum = Number(chapter);
  const jaBook = getJapaneseBookTitle(book);
  const modernJaBook = modernJapaneseBookNames[book];
  const meijiBook = meijiBookNames[book];
  const isNewTestament = testamentFor(book) === testaments[1];
  const canonical = chapterPath(book, chapterNum);

  const jaLabel = jaBook ? ` (${jaBook} ${chapter}章)` : "";
  const modernNote =
    modernJaBook && modernJaBook !== jaBook ? ` / ${modernJaBook}` : "";
  const editionsNote = isNewTestament
    ? "Taishō 1917 & Meiji 1880"
    : "Meiji 1887";
  const studyAidsNote = isNewTestament
    ? "with furigana & glosses"
    : "with dictionary glosses";

  const excerpts = firstVerseExcerpts(getChapterPageData(book, chapterNum));
  const excerptParts = [
    excerpts.ja ? `「${excerpts.ja}」` : "",
    excerpts.en ? `“${excerpts.en}”` : "",
  ].filter(Boolean);
  const excerptSuffix = excerptParts.length
    ? ` ${excerptParts.join(" ")} —`
    : "";

  const title = `${book} ${chapter}${jaLabel} — Classical Japanese & English Bible | ${SITE_NAME}`;
  const description = `Read ${bookTitle(book)} ${chapter}${jaBook ? ` (${jaBook} 第${chapter}章${modernNote})` : ""}:${excerptSuffix} classical Japanese Bible (${editionsNote}) alongside KJV/BSB ${studyAidsNote}.`;

  return buildMetadata({
    title,
    description,
    canonical,
    type: "article",
    keywords: [
      `${book} ${chapter}`,
      bookTitle(book),
      ...(jaBook ? [`${jaBook} ${chapter}章`, jaBook] : []),
      ...(modernJaBook && modernJaBook !== jaBook
        ? [`${modernJaBook} ${chapter}章`, modernJaBook]
        : []),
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
  const modernJaBook = modernJapaneseBookNames[book];
  const bookUrl = `${SITE_URL}${bookPath(book)}`;
  const bookAlternateNames = [
    ...(jaBook ? [jaBook] : []),
    ...(modernJaBook && modernJaBook !== jaBook ? [modernJaBook] : []),
  ];
  const graph: Record<string, unknown>[] = [];

  graph.push(
    {
      "@type": "WebPage",
      name: `${bookTitle(book)} ${data.chapterNumber}${jaBook ? ` (${jaBook} ${data.chapterNumber}章)` : ""}`,
      alternativeHeadline: jaBook
        ? `${jaBook} 第${data.chapterNumber}章`
        : undefined,
      description: `Read ${bookTitle(book)} ${data.chapterNumber} in the classical Japanese Bible alongside the King James Version or Berean Standard Bible.`,
      url: fullUrl,
      mainEntityOfPage: fullUrl,
      image: OG_IMAGE.url,
      inLanguage: ["ja", "en"],
      dateModified: SITE_MODIFIED,
      creator: CREATOR_PERSON,
      isPartOf: {
        "@type": "Book",
        name: bookTitle(book),
        alternateName:
          bookAlternateNames.length > 0 ? bookAlternateNames : undefined,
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

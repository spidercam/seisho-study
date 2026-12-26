import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CaretRight,
} from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { getJapaneseBookTitle, getVerseCounts } from "@/lib/book";
import {
  type BookName,
  bookNames,
  bookPath,
  bookTitle,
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

export function bookMetadata(book: BookName): Metadata {
  const jaBook = getJapaneseBookTitle(book);
  const modernJaBook = modernJapaneseBookNames[book];
  const meijiBook = meijiBookNames[book];
  const isNewTestament = testamentFor(book) === testaments[1];
  const verseCounts = getVerseCounts();
  const chapterCount = verseCounts[book].length;
  const canonical = bookPath(book);

  const jaLabel = jaBook ? ` (${jaBook})` : "";
  const modernNote =
    modernJaBook && modernJaBook !== jaBook ? ` / ${modernJaBook}` : "";
  const editionsNote = isNewTestament
    ? "Taishō 1917 & Meiji 1880"
    : "Meiji 1887";
  const studyAidsNote = isNewTestament
    ? "with furigana and English dictionary glosses"
    : "with English dictionary glosses";
  const chapterUnit = chapterCount === 1 ? "chapter" : "chapters";

  const title = `${bookTitle(book)}${jaLabel} — Classical Japanese & English Bible | ${SITE_NAME}`;
  const description = `Browse all ${chapterCount} ${chapterUnit} of the ${bookTitle(book)}${jaBook ? ` (${jaBook}${modernNote})` : ""} in the classical Japanese Bible (${editionsNote}) alongside the KJV or BSB ${studyAidsNote}.`;

  return buildMetadata({
    title,
    description,
    canonical,
    type: "website",
    keywords: [
      book,
      bookTitle(book),
      ...(jaBook ? [jaBook, `${jaBook} 文語訳`] : []),
      ...(modernJaBook && modernJaBook !== jaBook
        ? [modernJaBook, `${modernJaBook} 文語訳`]
        : []),
      ...(meijiBook && meijiBook !== jaBook ? [meijiBook] : []),
      "classical Japanese Bible",
      "文語訳聖書",
      "Japanese English Bible",
    ],
  });
}

export function renderBook(book: BookName) {
  const verseCounts = getVerseCounts();
  const chapters = verseCounts[book];
  const chapterCount = chapters.length;
  const totalVerses = chapters.reduce((sum, count) => sum + count, 0);
  const testament = testamentFor(book);
  const isNewTestament = testament === testaments[1];
  const jaBook = getJapaneseBookTitle(book);
  const modernJaBook = modernJapaneseBookNames[book];
  const meijiBook = meijiBookNames[book];
  const fullTitle = bookTitle(book);
  const canonical = bookPath(book);
  const fullUrl = `${SITE_URL}${canonical}`;
  const alternateNames = [
    book,
    ...(jaBook ? [jaBook] : []),
    ...(modernJaBook && modernJaBook !== jaBook ? [modernJaBook] : []),
    ...(meijiBook && meijiBook !== jaBook ? [meijiBook] : []),
  ];

  const bookIndex = bookNames.indexOf(book);
  const prevBook = bookIndex > 0 ? bookNames[bookIndex - 1] : undefined;
  const nextBook =
    bookIndex < bookNames.length - 1 ? bookNames[bookIndex + 1] : undefined;

  const editionSummary = isNewTestament
    ? "Taishō Revision (大正改訳, 1917) & Meiji Translation (明治元訳, 1880)"
    : "Meiji Translation (明治元訳, 1887)";

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: jaBook ? `${fullTitle} (${jaBook})` : fullTitle,
        alternateName: alternateNames,
        description: `Browse all ${chapterCount} ${chapterCount === 1 ? "chapter" : "chapters"} of the ${fullTitle} in the classical Japanese Bible alongside the King James Version or Berean Standard Bible.`,
        url: fullUrl,
        image: OG_IMAGE.url,
        inLanguage: ["ja", "en"],
        dateModified: SITE_MODIFIED,
        creator: CREATOR_PERSON,
        publisher: {
          "@type": "Organization",
          name: SITE_NAME,
          url: `${SITE_URL}/`,
        },
        about: {
          "@type": "Book",
          name: fullTitle,
          alternateName: alternateNames,
          url: fullUrl,
        },
        isPartOf: {
          "@type": "WebSite",
          name: SITE_NAME,
          url: `${SITE_URL}/`,
        },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: chapterCount,
          itemListElement: chapters.map((_, index) => {
            const ch = index + 1;
            return {
              "@type": "ListItem",
              position: ch,
              name: `${book} ${ch}`,
              url: `${SITE_URL}${chapterPath(book, ch)}`,
            };
          }),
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
            name: fullTitle,
            item: fullUrl,
          },
        ],
      },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <header className="border-b border-border/75">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 font-en-serif hover:text-primary"
          >
            <ArrowLeft aria-hidden className="size-4" />
            Seisho Study
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-5 py-8 sm:px-6 sm:py-12">
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
        >
          <Link href="/" className="transition-colors hover:text-foreground">
            Home
          </Link>
          <CaretRight aria-hidden className="size-3.5 opacity-60" />
          <Link
            href="/books/"
            className="transition-colors hover:text-foreground"
          >
            Books
          </Link>
          <CaretRight aria-hidden className="size-3.5 opacity-60" />
          <span aria-current="page" className="text-foreground">
            {book}
          </span>
        </nav>

        <section className="border-b border-border/75 pb-7">
          <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
            {testament.name}
          </p>
          <h1 className="mt-2 font-en-serif text-3xl tracking-tight sm:text-4xl">
            <span>{fullTitle}</span>
            {jaBook ? (
              <>
                {" "}
                <span
                  lang="ja"
                  className="scripture-heading mt-1 block text-xl font-normal tracking-[0.12em] text-primary sm:mt-1.5 sm:text-2xl"
                >
                  {jaBook}
                </span>
              </>
            ) : null}
          </h1>
          {meijiBook && meijiBook !== jaBook ? (
            <p className="mt-1.5 text-xs text-muted-foreground">
              Meiji 1880 title:{" "}
              <span lang="ja" className="font-serif text-foreground/90">
                {meijiBook}
              </span>
            </p>
          ) : null}

          <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <div>
              <dt className="sr-only">Japanese Edition</dt>
              <dd>{editionSummary}</dd>
            </div>
            <div>
              <dt className="sr-only">Length</dt>
              <dd className="tabular-nums">
                {chapterCount} {chapterCount === 1 ? "chapter" : "chapters"} ·{" "}
                {totalVerses.toLocaleString("en-US")} verses
              </dd>
            </div>
          </dl>

          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Read {fullTitle} verse by verse in classical Japanese (
            <span lang="ja">文語訳聖書</span>) alongside the King James Version
            or Berean Standard Bible,{" "}
            {isNewTestament
              ? "with modern-kana furigana and interactive English dictionary glosses."
              : "with interactive English dictionary glosses."}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href={chapterPath(book, 1)}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <BookOpen aria-hidden className="size-4" />
              Start reading Chapter 1
            </Link>
            <Link
              href="/books/"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border/75 px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground"
            >
              All 66 Books
            </Link>
          </div>
        </section>

        <section className="mt-8" aria-labelledby="chapters-heading">
          <h2 id="chapters-heading" className="font-en-serif text-2xl">
            Chapters
          </h2>
          <nav
            aria-label={`${book} chapters`}
            className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10"
          >
            {chapters.map((verses, index) => {
              const ch = index + 1;
              return (
                <Link
                  key={ch}
                  href={chapterPath(book, ch)}
                  prefetch={false}
                  className="group flex flex-col items-center justify-center rounded-lg border border-border/75 bg-card px-2 py-2.5 text-center transition-colors hover:border-primary/60 hover:bg-primary/5"
                >
                  <span className="font-en-serif text-base font-medium tabular-nums text-foreground group-hover:text-primary">
                    {ch}
                  </span>
                  <span className="text-[0.6875rem] tabular-nums text-muted-foreground">
                    {verses}v
                  </span>
                </Link>
              );
            })}
          </nav>
        </section>

        <nav
          aria-label="Adjacent books"
          className="mt-10 flex items-center justify-between gap-4 border-t border-border/70 pt-6 text-sm"
        >
          {prevBook ? (
            <Link
              href={bookPath(prevBook)}
              className="inline-flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-primary"
            >
              <ArrowLeft aria-hidden className="size-4" />
              <span>{prevBook}</span>
            </Link>
          ) : (
            <span />
          )}
          {nextBook ? (
            <Link
              href={bookPath(nextBook)}
              className="inline-flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-primary"
            >
              <span>{nextBook}</span>
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          ) : (
            <span />
          )}
        </nav>

        <SiteFooter className="mt-10" />
      </main>
    </>
  );
}

import { ArrowLeft } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { getJapaneseBookTitle, getVerseCounts } from "@/lib/book";
import {
  bookNames,
  bookPath,
  bookSlug,
  bookTitle,
  chapterPath,
  testaments,
} from "@/lib/chapter";
import { buildMetadata, CREATOR_PERSON, JsonLd, SITE_NAME } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

const title = `Books of the Bible (文語訳聖書 全66巻) | ${SITE_NAME}`;
const description =
  "Browse all 66 books and 1,189 chapters of the classical Japanese Bible (Meiji 1880/1887 & Taishō 1917) alongside the King James Version or Berean Standard Bible.";

export const metadata = buildMetadata({
  title,
  description,
  canonical: "/books/",
  keywords: [
    "books of the Bible in Japanese",
    "classical Japanese Bible index",
    "文語訳聖書 目次",
    "Old Testament Japanese",
    "New Testament Japanese",
    "Meiji Bible",
    "Taisho Bible",
  ],
});

export default function BooksIndexPage() {
  const verseCounts = getVerseCounts();
  const bookEntries = bookNames.map((book) => ({
    book,
    slug: bookSlug(book),
    fullTitle: bookTitle(book),
    jaTitle: getJapaneseBookTitle(book),
    chapters: verseCounts[book].length,
  }));
  const byName = new Map(bookEntries.map((entry) => [entry.book, entry]));

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Books of the Classical Japanese & English Bible",
        description,
        url: `${SITE_URL}/books/`,
        inLanguage: ["ja", "en"],
        author: CREATOR_PERSON,
        creator: CREATOR_PERSON,
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: `${SITE_URL}/` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: bookEntries.length,
          itemListElement: bookEntries.map((entry, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: entry.jaTitle
              ? `${entry.fullTitle} (${entry.jaTitle})`
              : entry.fullTitle,
            url: `${SITE_URL}${bookPath(entry.book)}`,
          })),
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
      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-6 sm:py-14">
        <h1 className="font-en-serif text-3xl tracking-tight sm:text-4xl">
          Books of the Bible
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
          All 66 books of the classical Japanese Bible (
          <span lang="ja">文語訳聖書</span> — Meiji Old &amp; New Testament and
          Taishō New Testament) alongside the King James Version or Berean
          Standard Bible.
        </p>

        {testaments.map((testament) => (
          <section
            key={testament.name}
            className="mt-10"
            aria-labelledby={`testament-${testament.name.toLowerCase().replace(/\s+/g, "-")}`}
          >
            <h2
              id={`testament-${testament.name.toLowerCase().replace(/\s+/g, "-")}`}
              className="border-b border-border pb-2 font-en-serif text-2xl"
            >
              {testament.name}
            </h2>
            <div className="mt-5 columns-1 gap-5 sm:columns-2 lg:columns-3">
              {testament.books.map((book) => {
                const entry = byName.get(book);
                if (!entry) return null;
                return (
                  <article
                    key={book}
                    className="mb-5 break-inside-avoid rounded-lg border border-border/75 bg-card p-4"
                  >
                    <h3 className="font-en-serif text-lg leading-snug">
                      <Link
                        href={bookPath(book)}
                        prefetch={false}
                        className="hover:text-primary hover:underline underline-offset-4"
                      >
                        {book}
                      </Link>
                      {entry.jaTitle ? (
                        <span
                          lang="ja"
                          className="ml-2 font-serif text-sm font-normal text-muted-foreground"
                        >
                          {entry.jaTitle}
                        </span>
                      ) : null}
                    </h3>
                    <nav
                      className="mt-3 flex flex-wrap gap-1.5"
                      aria-label={`${book} chapters`}
                    >
                      {Array.from(
                        { length: entry.chapters },
                        (_, i) => i + 1,
                      ).map((ch) => (
                        <Link
                          key={ch}
                          href={chapterPath(book, ch)}
                          prefetch={false}
                          className="inline-flex min-w-8 items-center pointer-coarse:min-h-11 pointer-coarse:min-w-11 justify-center rounded border border-border/60 px-1.5 py-0.5 text-xs tabular-nums text-muted-foreground transition-colors hover:border-primary/60 hover:bg-primary/5 hover:text-foreground"
                        >
                          {ch}
                        </Link>
                      ))}
                    </nav>
                  </article>
                );
              })}
            </div>
          </section>
        ))}

        <SiteFooter className="mt-14" />
      </main>
    </>
  );
}

import Link from "next/link";
import { HomeContinueReading } from "@/components/home-continue-reading";
import { HomePassageSelector } from "@/components/home-passage-selector";
import { HomeSearchBar } from "@/components/home-search-bar";
import { SiteFooter } from "@/components/site-footer";
import { getVerseCounts } from "@/lib/book";
import { type BookName, chapterPath } from "@/lib/chapter";
import { buildMetadata, CREATOR_PERSON, JsonLd, SITE_NAME } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

const title = "Seisho Study — Classical Japanese Bible (文語訳聖書) & KJV/BSB";
const description =
  "Read and search the complete classical Japanese Bible (文語訳聖書 — Meiji 1880/1887 & Taishō 1917) verse by verse alongside the King James Version or Berean Standard Bible, with furigana and dictionary glosses.";

export const metadata = buildMetadata({
  title,
  description,
  canonical: "/",
  type: "website",
  keywords: [
    "classical Japanese Bible",
    "bungo Bible",
    "文語訳聖書",
    "大正改訳",
    "明治元訳",
    "Japanese English parallel Bible",
    "Japanese Bible with furigana",
    "Seisho Study",
    "KJV Japanese Bible",
    "BSB Japanese Bible",
  ],
});

const POPULAR_CHAPTERS: ReadonlyArray<{
  book: BookName;
  chapter: number;
  label: string;
  ja: string;
}> = [
  { book: "Genesis", chapter: 1, label: "Genesis 1", ja: "創世記 1章" },
  { book: "Psalms", chapter: 23, label: "Psalm 23", ja: "詩篇 23篇" },
  { book: "Matthew", chapter: 5, label: "Matthew 5", ja: "マタイ伝 5章" },
  { book: "John", chapter: 1, label: "John 1", ja: "ヨハネ伝 1章" },
  { book: "Romans", chapter: 8, label: "Romans 8", ja: "ロマ書 8章" },
  {
    book: "1 Corinthians",
    chapter: 13,
    label: "1 Corinthians 13",
    ja: "コリント前書 13章",
  },
];

export default function Home() {
  const verseCounts = getVerseCounts();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName: [
      "文語訳聖書",
      "Classical Japanese & English Parallel Bible",
    ],
    url: `${SITE_URL}/`,
    description,
    inLanguage: ["ja", "en"],
    creator: CREATOR_PERSON,
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <div className="nami">
      <JsonLd data={jsonLd} />
      <main className="mx-auto flex min-h-svh max-w-2xl flex-col px-5 pt-[clamp(3rem,15svh,10rem)] pb-10 sm:px-8">
        <div>
          <h1 className="mb-8 text-center">
            <span
              lang="ja"
              className="scripture-heading block text-sm tracking-[0.25em] text-primary"
            >
              文語訳聖書
            </span>{" "}
            <span className="mt-2 block font-en-serif text-4xl tracking-tight sm:text-5xl">
              Seisho Study
            </span>
          </h1>
          <HomeSearchBar verseCounts={verseCounts} />
          <HomePassageSelector verseCounts={verseCounts} />
          <HomeContinueReading verseCounts={verseCounts} />
        </div>

        <section
          aria-labelledby="home-intro-heading"
          className="mt-14 mb-10 border-t border-border/60 pt-8 text-center sm:mt-16"
        >
          <h2 id="home-intro-heading" className="sr-only">
            About Seisho Study and starting chapters
          </h2>
          <p className="mx-auto max-w-xl text-sm leading-relaxed text-muted-foreground">
            Read the complete 66-book classical Japanese Bible (
            <span lang="ja">文語訳聖書</span> — Meiji 1880/1887 &amp; Taishō
            1917) verse by verse alongside the King James Version (KJV) or
            Berean Standard Bible (BSB), with New Testament furigana and
            interactive English dictionary glosses.
          </p>
          <p
            lang="ja"
            className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-muted-foreground/90"
          >
            明治元訳・大正改訳の文語訳聖書全66巻を、英訳（KJV・BSB）と対照しながらフリガナ・英和語釈付きで読めます。
          </p>

          <nav
            aria-label="Popular starting chapters"
            className="mt-6 flex flex-wrap items-center justify-center gap-2"
          >
            {POPULAR_CHAPTERS.map((item) => (
              <Link
                key={`${item.book}-${item.chapter}`}
                href={chapterPath(item.book, item.chapter)}
                className="inline-flex items-baseline gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 text-xs transition-colors hover:border-primary/60 hover:bg-primary/5"
              >
                <span className="font-en-serif font-medium text-foreground">
                  {item.label}
                </span>
                <span
                  lang="ja"
                  className="text-[0.6875rem] text-muted-foreground"
                >
                  {item.ja}
                </span>
              </Link>
            ))}
          </nav>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium">
            <Link
              href="/books/"
              className="text-primary underline decoration-primary/40 underline-offset-4 transition-colors hover:decoration-primary"
            >
              Browse all 66 books
            </Link>
            <Link
              href="/about/"
              className="text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
            >
              About &amp; study guide
            </Link>
          </div>
        </section>

        <SiteFooter className="mt-auto pt-6" />
      </main>
    </div>
  );
}

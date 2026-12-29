import { HomeContinueReading } from "@/components/home-continue-reading";
import { HomePassageSelector } from "@/components/home-passage-selector";
import { HomeSearchBar } from "@/components/home-search-bar";
import { SiteFooter } from "@/components/site-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { getVerseCounts } from "@/lib/book";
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
      <div className="absolute top-4 right-4 sm:right-6">
        <ThemeToggle />
      </div>
      <main className="mx-auto flex min-h-svh max-w-2xl flex-col px-5 pt-16 sm:pt-[clamp(4rem,15svh,9rem)] pb-7 sm:px-8">
        <div>
          <h1 className="text-center">
            <span
              lang="ja"
              className="scripture-heading block text-sm tracking-[0.25em] text-primary"
            >
              文語訳聖書
            </span>{" "}
            <span className="mt-2 block font-en-serif text-[2.65rem] leading-tight tracking-tight sm:text-6xl">
              Seisho Study
            </span>
          </h1>
          <p className="mx-auto mt-2 mb-7 text-center text-sm text-balance text-muted-foreground sm:text-base">
            Read the classical Japanese Bible alongside English.
          </p>
          <HomeSearchBar verseCounts={verseCounts} />
          <HomePassageSelector verseCounts={verseCounts} />
          <HomeContinueReading verseCounts={verseCounts} />
        </div>

        <div className="mx-auto mt-12 mb-10 max-w-xl text-center text-sm leading-relaxed text-balance text-muted-foreground">
          <p>
            Compare the Meiji and Taishō New Testaments with the KJV or BSB. Tap
            a word for its English gloss, or turn on furigana as you read.
          </p>
          <p lang="ja" className="mt-2 text-xs leading-relaxed">
            文語訳聖書全66巻を英訳と対照しながら読めます。新約聖書はふりがな付きです。
          </p>
        </div>

        <SiteFooter className="mt-auto pt-6" />
      </main>
    </div>
  );
}

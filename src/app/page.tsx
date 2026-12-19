import { HomePassageSelector } from "@/components/home-passage-selector";
import { HomeSearchBar } from "@/components/home-search-bar";
import { getVerseCounts } from "@/lib/book";
import { buildMetadata, JsonLd, SITE_NAME } from "@/lib/seo";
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
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <main className="mx-auto min-h-svh max-w-2xl px-5 pt-[clamp(3rem,17svh,11rem)] pb-12 sm:px-8">
        <h1 className="mb-8 text-center">
          <span
            lang="ja"
            className="scripture-heading block text-sm tracking-[0.25em] text-primary"
          >
            文語訳聖書
          </span>
          <span className="mt-2 block font-en-serif text-4xl tracking-tight sm:text-5xl">
            Seisho Study
          </span>
        </h1>
        <HomeSearchBar verseCounts={verseCounts} />
        <HomePassageSelector verseCounts={verseCounts} />
      </main>
    </>
  );
}

import { ArrowLeft, BookOpen } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { buildMetadata, CREATOR_PERSON, JsonLd, SITE_NAME } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

const title = `About & Study Guide — Classical Japanese Bible (文語訳聖書) | ${SITE_NAME}`;
const description =
  "Learn about the 文語訳聖書 editions (Meiji 1880/1887 & Taishō 1917), KJV & BSB parallel translations, furigana and dictionary glosses, and reading classical Japanese (文語).";

export const metadata = buildMetadata({
  title,
  description,
  canonical: "/about/",
  keywords: [
    "文語訳聖書",
    "classical Japanese Bible",
    "Meiji Bible",
    "Taisho Bible",
    "大正改訳",
    "明治元訳",
    "bungo Japanese grammar",
    "Seisho Study",
  ],
});

export default function AboutPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        name: "About Seisho Study & Classical Japanese Study Guide",
        description,
        url: `${SITE_URL}/about/`,
        inLanguage: ["en", "ja"],
        author: CREATOR_PERSON,
        creator: CREATOR_PERSON,
        isPartOf: {
          "@type": "WebSite",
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
            name: "About & Study Guide",
            item: `${SITE_URL}/about/`,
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
      <main className="mx-auto max-w-2xl px-5 py-10 sm:px-6 sm:py-16">
        <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
          About &amp; Study Guide
        </p>
        <h1 className="mt-2 font-en-serif text-3xl tracking-tight sm:text-4xl">
          Reading the Classical Japanese Bible
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Seisho Study pairs the complete 66-book classical Japanese Bible (
          <span lang="ja">文語訳聖書</span>) verse by verse with English
          translations so readers can study scripture and literary Japanese side
          by side—free, offline-capable, and without ads.
        </p>

        <section className="mt-9 border-t border-border pt-7">
          <h2 className="font-en-serif text-2xl">
            Japanese Editions (<span lang="ja">文語訳聖書</span>)
          </h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            The classical Japanese Bible was translated during the Meiji and
            Taishō eras and remains one of the most influential works of modern
            Japanese prose. Seisho Study includes all 1,189 chapters from two
            public-domain editions:
          </p>
          <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-muted-foreground">
            <li>
              <strong className="font-medium text-foreground">
                Meiji Translation (<span lang="ja">明治元訳</span>, 1880 / 1887)
              </strong>{" "}
              — The first complete Japanese Bible. The New Testament was
              completed in 1880 (presented here from the public transcription of
              the 1904 <span lang="ja">新約全書</span>), and the Old Testament
              was completed in 1887.
            </li>
            <li>
              <strong className="font-medium text-foreground">
                Taishō Revision (<span lang="ja">大正改訳</span>, 1917)
              </strong>{" "}
              — A revised New Testament widely prized for its cadence and
              clarity. Every New Testament chapter on Seisho Study lets you
              switch between—or compare—the Taishō 1917 and Meiji 1880 texts.
            </li>
          </ul>
        </section>

        <section className="mt-9 border-t border-border pt-7">
          <h2 className="font-en-serif text-2xl">English Parallel Texts</h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            Each chapter can be read alongside either the{" "}
            <strong className="font-medium text-foreground">
              King James Version (KJV)
            </strong>{" "}
            or the{" "}
            <strong className="font-medium text-foreground">
              Berean Standard Bible (BSB)
            </strong>
            . Both English texts are in the public domain and aligned verse for
            verse with the Japanese paragraphs, including combined-verse ranges.
          </p>
        </section>

        <section className="mt-9 border-t border-border pt-7">
          <h2 className="font-en-serif text-2xl">
            Furigana &amp; Kanji Dictionary Glosses
          </h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            New Testament chapters include inline furigana rendered in modern
            kana while leaving the original kanji and historical orthography
            untouched. Old Testament chapters preserve the 1887 text without
            inline furigana, while still providing lookup glosses.
          </p>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            Tap or click any glossed word to view its reading, part of speech,
            and concise English meanings drawn from{" "}
            <a
              href="https://www.edrdg.org/jmdict/j_jmdict.html"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-border underline-offset-4 hover:text-foreground"
            >
              JMdict
            </a>{" "}
            and JMnedict (EDRDG, CC BY-SA 4.0), alongside dedicated classical
            Japanese notes marked <span lang="ja">文語の注</span>. You can
            bookmark verses, save vocabulary words, and export your study list
            to CSV or Anki TSV.
          </p>
        </section>

        <section className="mt-9 border-t border-border pt-7">
          <h2 className="font-en-serif text-2xl">
            Brief Orientation to Classical Japanese (<span lang="ja">文語</span>
            )
          </h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            If you read modern Japanese, a few recurring forms will help you
            settle into <span lang="ja">文語</span> quickly:
          </p>
          <dl className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
            <div>
              <dt className="font-medium text-foreground">
                Historical kana (<span lang="ja">旧仮名遣い</span>)
              </dt>
              <dd className="mt-0.5">
                Characters such as <span lang="ja">は・ひ・ふ・へ・ほ</span>{" "}
                inside a word are often pronounced{" "}
                <span lang="ja">わ・い・う・え・お</span> (for example,{" "}
                <span lang="ja">言ひける</span> is read{" "}
                <span lang="ja">いいける</span>), and{" "}
                <span lang="ja">ゐ・ゑ</span> correspond to modern{" "}
                <span lang="ja">い・え</span>.
              </dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">
                Copula &amp; existence (<span lang="ja">なり・あり・をり</span>)
              </dt>
              <dd className="mt-0.5">
                <span lang="ja">なり</span> corresponds to modern{" "}
                <span lang="ja">である</span> (“is / to be”), while{" "}
                <span lang="ja">あり</span> and <span lang="ja">をり</span>{" "}
                correspond to <span lang="ja">ある</span> and{" "}
                <span lang="ja">いる</span>.
              </dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">
                Common auxiliaries (<span lang="ja">ず・き・けり・べし</span>)
              </dt>
              <dd className="mt-0.5">
                <span lang="ja">ず</span> negates a verb (like{" "}
                <span lang="ja">ない</span>), <span lang="ja">き</span> and{" "}
                <span lang="ja">けり</span> mark past or narrative tense, and{" "}
                <span lang="ja">べし</span> expresses necessity, obligation, or
                future certainty (“shall / must”).
              </dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">
                Honorific &amp; narrative phrasing (
                <span lang="ja">給ふ・言ひけるは</span>)
              </dt>
              <dd className="mt-0.5">
                <span lang="ja">給ふ</span> (<span lang="ja">たまう</span>)
                attaches to verbs as a reverent honorific for God or Christ, and{" "}
                <span lang="ja">言ひけるは</span> introduces direct speech
                (“said, …”).
              </dd>
            </div>
          </dl>
        </section>

        <section className="mt-9 border-t border-border pt-7">
          <h2 className="font-en-serif text-2xl">
            Creator &amp; Start Reading
          </h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            Seisho Study is built and maintained by{" "}
            <a
              href="https://cammorgan.com/"
              className="underline decoration-border underline-offset-4 hover:text-foreground"
            >
              Cam Morgan
            </a>
            . Typefaces use{" "}
            <a
              href="https://furifont.antfu.me/"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-border underline-offset-4 hover:text-foreground"
            >
              Furifont
            </a>{" "}
            (SIL Open Font License).
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/books/"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <BookOpen aria-hidden className="size-4" />
              Browse all 66 books
            </Link>
            <Link
              href="/1/"
              className="inline-flex min-h-10 items-center rounded-lg border border-border/75 px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-primary/5"
            >
              Read John 1
            </Link>
            <Link
              href="/genesis/1/"
              className="inline-flex min-h-10 items-center rounded-lg border border-border/75 px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-primary/5"
            >
              Read Genesis 1
            </Link>
          </div>
        </section>

        <SiteFooter className="mt-12" />
      </main>
    </>
  );
}

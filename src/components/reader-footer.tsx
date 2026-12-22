import { BookOpen, Heart, Info } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { type Translation, translations } from "@/lib/chapter";

export function ReaderFooter({
  hasEditions,
  translation,
}: {
  hasEditions: boolean;
  translation: Translation;
}) {
  return (
    <footer className="mt-14 space-y-3 border-t border-border/70 pt-6 text-xs leading-relaxed text-muted-foreground sm:text-[0.8125rem] [&>p]:mx-auto [&>p]:max-w-[72ch]">
      <p className="text-justify">
        {hasEditions ? (
          <>
            The Meiji New Testament (<span lang="ja">明治元訳</span>) is from
            1880 (the Old Testament was completed in 1887). The Taishō Revision
            (<span lang="ja">大正改訳</span>) is from 1917. Both Japanese texts
            and the {translations[translation]} are in the public domain. The
            Meiji wording follows the public transcription of the 1904 New
            Testament (<span lang="ja">新約全書</span>). Furigana is rendered in
            modern kana while the base characters remain unchanged.
          </>
        ) : (
          <>
            The Meiji Old Testament (<span lang="ja">明治元訳</span>, 1887) and
            the {translations[translation]} are in the public domain. Glosses
            show dictionary readings. The source text has no inline furigana.
          </>
        )}
      </p>
      <p className="text-justify">
        Typefaces:{" "}
        <a
          className="underline decoration-border underline-offset-4 hover:text-foreground"
          href="https://furifont.antfu.me/"
          target="_blank"
          rel="noreferrer"
        >
          Furifont
        </a>{" "}
        serif and sans (SIL Open Font License, built from Source Han; built-in
        furigana disabled so readings match this edition). English dictionary
        glosses are shortened from{" "}
        <a
          className="underline decoration-border underline-offset-4 hover:text-foreground"
          href="https://www.edrdg.org/jmdict/j_jmdict.html"
          target="_blank"
          rel="noreferrer"
        >
          JMdict
        </a>{" "}
        and JMnedict (EDRDG) under CC BY-SA 4.0. Notes marked{" "}
        <span lang="ja">文語の注</span> are study notes for literary Japanese.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        <Link
          href="/books/"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border/70 px-4 py-2 font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:translate-y-px"
        >
          <BookOpen aria-hidden className="size-4" />
          All 66 Books
        </Link>
        <Link
          href="/about/"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border/70 px-4 py-2 font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:translate-y-px"
        >
          <Info aria-hidden className="size-4" />
          About &amp; Study Guide
        </Link>
        <Link
          href="/support/"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border/70 px-4 py-2 font-medium text-primary transition-colors hover:border-primary/60 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:translate-y-px"
        >
          <Heart aria-hidden className="size-4" />
          Support This Project
        </Link>
      </div>
      <p className="pt-1 text-center text-xs text-muted-foreground/90">
        Built by{" "}
        <a
          href="https://cammorgan.com/"
          className="underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
        >
          Cam Morgan
        </a>
      </p>
    </footer>
  );
}

import { ArrowLeft, Coffee, Heart } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({
  title: "Support Seisho Study",
  description:
    "Support Seisho Study and help cover ongoing site maintenance and hosting costs.",
  canonical: "/support/",
});

export default function SupportPage() {
  return (
    <>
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
        <h1 className="font-en-serif text-4xl tracking-tight sm:text-5xl">
          Support Seisho Study
        </h1>
        <p className="mt-5 text-lg leading-relaxed">
          Seisho Study is a free tool for reading the Bible in classical
          Japanese alongside English. If you find it helpful, please consider
          supporting my work to help cover ongoing site maintenance and hosting
          costs.
        </p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <a
            href="https://buymeacoffee.com/spidercam"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#ffdd00] px-6 font-semibold text-black transition-colors hover:bg-[#ffcd00]"
          >
            <Coffee aria-hidden className="size-5 fill-white" />
            Buy me a coffee
          </a>
          <a
            href="https://github.com/sponsors/spidercam"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-border bg-card px-6 font-semibold transition-colors hover:bg-accent"
          >
            <Heart
              aria-hidden
              className="size-5 text-pink-600 dark:text-pink-400"
            />
            Sponsor on GitHub
          </a>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          One-time or monthly support is available through either service.
          GitHub requires an account.
        </p>
        <section className="mt-9 border-t border-border pt-7">
          <h2 className="font-en-serif text-2xl">Keeping the site online</h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Seisho Study has no ads, subscriptions, or paywalls. Contributions
            go toward domain and hosting expenses as well as the ongoing
            maintenance needed to keep the site running smoothly.
          </p>
        </section>
        <p className="mt-8 border-t border-border pt-6 font-en-serif text-lg">
          Seisho Study is free for everyone to use. Thanks for your support.
        </p>
        <SiteFooter className="mt-12" />
      </main>
    </>
  );
}

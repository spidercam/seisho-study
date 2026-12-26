import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { chapterPath } from "@/lib/chapter";
import { SITE_NAME } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: `Page Not Found | ${SITE_NAME}`,
  description:
    "The requested scripture passage or page could not be found on Seisho Study.",
  robots: {
    index: false,
    follow: true,
  },
};

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 py-20 text-center">
      <p className="font-en-serif text-sm tracking-wide text-muted-foreground">
        Seisho Study
      </p>
      <h1 className="mt-3 font-serif text-5xl font-normal tracking-tight">
        404
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
        That passage or page could not be found. Return to the homepage to
        search or choose any book, chapter, and verse.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className={cn(buttonVariants({ variant: "default", size: "lg" }))}
        >
          Home
        </Link>
        <Link
          href={chapterPath("John", 1)}
          className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
        >
          Read John 1
        </Link>
        <Link
          href="/books/"
          className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
        >
          All 66 Books
        </Link>
      </div>
    </main>
  );
}

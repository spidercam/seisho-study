import Link from "next/link";

export function SiteFooter({ className = "" }: { className?: string }) {
  return (
    <footer
      className={`border-t border-border/70 pt-6 text-xs text-muted-foreground ${className}`}
    >
      <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
        <nav
          aria-label="Site navigation"
          className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5"
        >
          <Link
            href="/books/"
            className="transition-colors hover:text-foreground hover:underline underline-offset-4"
          >
            All 66 Books
          </Link>
          <Link
            href="/about/"
            className="transition-colors hover:text-foreground hover:underline underline-offset-4"
          >
            About &amp; Study Guide
          </Link>
          <Link
            href="/support/"
            className="transition-colors hover:text-foreground hover:underline underline-offset-4"
          >
            Support This Project
          </Link>
        </nav>
        <p>
          Built by{" "}
          <a
            href="https://cammorgan.com/"
            className="underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
          >
            Cam Morgan
          </a>
        </p>
      </div>
    </footer>
  );
}

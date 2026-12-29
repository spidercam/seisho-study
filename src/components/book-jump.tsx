"use client";

import type { ReactNode } from "react";

export function BookJump({ children }: { children: ReactNode }) {
  return (
    <form
      className="sticky top-2 z-10 mt-5 flex max-w-md items-center gap-2 rounded-xl border border-border/80 bg-card/95 p-1.5 shadow-sm backdrop-blur-sm"
      onSubmit={(event) => {
        event.preventDefault();
        const id = new FormData(event.currentTarget).get("book");
        if (typeof id === "string") {
          const book = document.getElementById(id);
          book?.focus({ preventScroll: true });
          book?.scrollIntoView({ block: "start" });
        }
      }}
    >
      <select
        aria-label="Jump to a book"
        name="book"
        required
        defaultValue=""
        className="h-11 min-w-0 flex-1 rounded-lg bg-transparent px-2 text-base focus-visible:outline-2 focus-visible:outline-ring"
      >
        <option disabled value="">
          Jump to a book
        </option>
        {children}
      </select>
      <button
        type="submit"
        className="h-11 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Go
      </button>
    </form>
  );
}

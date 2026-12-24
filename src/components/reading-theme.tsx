"use client";

import { useTheme } from "next-themes";
import type { ScriptureFace } from "@/components/font-size";

const themes = [
  { value: "light", label: "Light", swatch: "bg-[#f5f7f6] text-[#19213d]" },
  {
    value: "bunko",
    label: "Book",
    swatch: "bg-[#f7efd9] text-[#863f2f] font-serif",
  },
  { value: "dark", label: "Dark", swatch: "bg-[#12192f] text-[#e4e8e4]" },
];

export function ReadingTheme({
  onFace,
}: {
  onFace: (face: ScriptureFace) => void;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <fieldset>
      <legend className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Reading theme
      </legend>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {themes.map(({ value, label, swatch }) => (
          <button
            key={value}
            type="button"
            aria-pressed={resolvedTheme === value}
            onClick={() => {
              if (value === "bunko") onFace("serif");
              setTheme(value);
            }}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border text-xs font-medium hover:bg-muted aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary"
          >
            <span
              lang="ja"
              aria-hidden
              className={`grid size-6 place-items-center rounded border border-black/15 text-sm ${swatch}`}
            >
              文
            </span>
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

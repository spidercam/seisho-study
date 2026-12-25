"use client";

import { TextAa } from "@phosphor-icons/react/ssr";
import { lazy, Suspense, useRef, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const FontSettingsPanel = lazy(() =>
  import("@/components/font-settings-panel").then((mod) => ({
    default: mod.FontSettingsPanel,
  })),
);

export const SCRIPTURE_SIZES = [
  "1.375rem",
  "1.625rem",
  "1.9375rem",
  "2.25rem",
] as const;

export const DEFAULT_SCRIPTURE_STEP = 0;

export type ScriptureFace = "serif" | "sans";

export function FontSettings(props: {
  hasStudyAids: boolean;
  hasFurigana: boolean;
  hasEditions: boolean;
  step: number;
  onStep: (step: number) => void;
  face: ScriptureFace;
  onFace: (face: ScriptureFace) => void;
  showFurigana: boolean;
  unknownOnly: boolean;
  onUnknownOnly: () => void;
  onToggleFurigana: () => void;
  showGlossHints: boolean;
  onToggleGlossHints: () => void;
  verticalMode: boolean;
  onToggleVerticalMode: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="Reading and typography settings"
        aria-expanded={open}
        aria-haspopup="dialog"
        data-popup-open={open ? "" : undefined}
        className={cn(
          buttonVariants({ variant: "outline", size: "icon" }),
          "size-8.5",
        )}
        onPointerEnter={() => setMounted(true)}
        onFocus={() => setMounted(true)}
        onClick={() => {
          setMounted(true);
          setOpen((prev) => !prev);
        }}
      >
        <TextAa aria-hidden />
      </button>
      {mounted && (
        <Suspense fallback={null}>
          <FontSettingsPanel
            open={open}
            onOpenChange={setOpen}
            anchorRef={triggerRef}
            {...props}
          />
        </Suspense>
      )}
    </>
  );
}

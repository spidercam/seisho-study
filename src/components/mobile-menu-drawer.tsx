"use client";

import { Dialog } from "@base-ui/react/dialog";
import {
  BookBookmark,
  BookOpen,
  Columns,
  Moon,
  Sun,
  X,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";
import type * as React from "react";
import { SCRIPTURE_SIZES, type ScriptureFace } from "@/components/font-size";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function MobileMenuDrawer({
  open,
  onClose,
  triggerRef,
  studyCount,
  showEnglish,
  parallelLabel,
  onToggleEnglish,
  onOpenLibrary,
  resolvedTheme,
  onToggleTheme,
  hasStudyAids,
  hasFurigana,
  step,
  onStep,
  face,
  onFace,
  showFurigana,
  onToggleFurigana,
  showGlossHints,
  onToggleGlossHints,
  verticalMode,
  onToggleVerticalMode,
}: {
  open: boolean;
  onClose: () => void;
  triggerRef?: React.RefObject<HTMLElement | null>;
  studyCount: number;
  showEnglish: boolean;
  parallelLabel: string;
  onToggleEnglish: () => void;
  onOpenLibrary: () => void;
  resolvedTheme: string | undefined;
  onToggleTheme: () => void;
  hasStudyAids: boolean;
  hasFurigana: boolean;
  step: number;
  onStep: (step: number) => void;
  face: ScriptureFace;
  onFace: (face: ScriptureFace) => void;
  showFurigana: boolean;
  onToggleFurigana: () => void;
  showGlossHints: boolean;
  onToggleGlossHints: () => void;
  verticalMode: boolean;
  onToggleVerticalMode: () => void;
}) {
  const atMin = step <= 0;
  const atMax = step >= SCRIPTURE_SIZES.length - 1;
  const isDark = resolvedTheme === "dark";

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-[2px] transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          finalFocus={triggerRef}
          aria-label="Reader menu"
          className="fixed inset-y-0 right-0 z-50 flex w-[min(21rem,88vw)] flex-col border-l border-border bg-popover text-popover-foreground shadow-2xl outline-none transition-transform duration-200 ease-out data-ending-style:translate-x-full data-starting-style:translate-x-full"
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <Link
              href="/"
              onClick={onClose}
              className="font-en-serif text-base font-semibold text-foreground"
            >
              Seisho Study
            </Link>
            <Dialog.Close
              aria-label="Close menu"
              className="flex size-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X aria-hidden className="size-4.5" />
            </Dialog.Close>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {/* Quick Actions */}
            <div className="space-y-1.5">
              <p className="px-1 text-[0.7rem] font-semibold tracking-wider text-muted-foreground uppercase">
                Study &amp; View
              </p>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLibrary();
                }}
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/80"
              >
                <span className="flex items-center gap-2.5">
                  <BookBookmark
                    aria-hidden
                    className="size-4 text-muted-foreground"
                  />
                  <span>Study Library</span>
                </span>
                {studyCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums">
                    {studyCount}
                  </span>
                )}
              </button>

              <MobileSwitchRow
                icon={
                  <Columns
                    aria-hidden
                    className="size-4 text-muted-foreground"
                  />
                }
                label="Parallel English"
                description={parallelLabel}
                checked={showEnglish}
                onToggle={onToggleEnglish}
              />

              <button
                type="button"
                onClick={onToggleTheme}
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/80"
              >
                <span className="flex items-center gap-2.5">
                  {isDark ? (
                    <Sun aria-hidden className="size-4 text-muted-foreground" />
                  ) : (
                    <Moon
                      aria-hidden
                      className="size-4 text-muted-foreground"
                    />
                  )}
                  <span>Color Theme</span>
                </span>
                <span className="text-xs font-normal text-muted-foreground">
                  {isDark ? "Dark" : "Light"}
                </span>
              </button>

              <Link
                href="/books/"
                onClick={onClose}
                className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted/80"
              >
                <BookOpen
                  aria-hidden
                  className="size-4 text-muted-foreground"
                />
                <span>All 66 Books</span>
              </Link>
            </div>

            {/* Text Size & Typeface */}
            <div className="space-y-3 border-t border-border/80 pt-4">
              <div>
                <div className="flex items-center justify-between px-1">
                  <p className="text-[0.7rem] font-semibold tracking-wider text-muted-foreground uppercase">
                    Text Size
                  </p>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {step + 1} / {SCRIPTURE_SIZES.length}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-h-10 px-3"
                    aria-label="Decrease text size"
                    disabled={atMin}
                    onClick={() => onStep(step - 1)}
                  >
                    <span aria-hidden className="text-xs leading-none">
                      A−
                    </span>
                  </Button>
                  <div
                    className="flex flex-1 items-center justify-center gap-1"
                    role="group"
                    aria-label="Choose text size step"
                  >
                    {SCRIPTURE_SIZES.map((_, index) => (
                      <button
                        key={index}
                        type="button"
                        aria-label={`Text size ${index + 1} of ${SCRIPTURE_SIZES.length}`}
                        aria-pressed={index === step}
                        onClick={() => onStep(index)}
                        className="flex h-9 min-w-7 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "h-1.5 rounded-full transition-all",
                            index === step
                              ? "w-5 bg-primary"
                              : "w-1.5 bg-border",
                          )}
                        />
                      </button>
                    ))}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-h-10 px-3"
                    aria-label="Increase text size"
                    disabled={atMax}
                    onClick={() => onStep(step + 1)}
                  >
                    <span aria-hidden className="text-base leading-none">
                      A+
                    </span>
                  </Button>
                </div>
              </div>

              <div>
                <p className="px-1 text-[0.7rem] font-semibold tracking-wider text-muted-foreground uppercase">
                  Typeface
                </p>
                <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-muted p-0.5">
                  <Button
                    size="sm"
                    className="min-h-10"
                    variant={face === "serif" ? "default" : "ghost"}
                    aria-pressed={face === "serif"}
                    onClick={() => onFace("serif")}
                  >
                    <span className="font-serif">Serif</span>
                  </Button>
                  <Button
                    size="sm"
                    className="min-h-10"
                    variant={face === "sans" ? "default" : "ghost"}
                    aria-pressed={face === "sans"}
                    onClick={() => onFace("sans")}
                  >
                    <span className="font-sans">Sans</span>
                  </Button>
                </div>
              </div>
            </div>

            {/* Reading & Study Aids */}
            <div className="space-y-1 border-t border-border/80 pt-4">
              <p className="px-1 pb-1 text-[0.7rem] font-semibold tracking-wider text-muted-foreground uppercase">
                Reading &amp; Study Aids
              </p>
              {hasStudyAids && hasFurigana && (
                <MobileSwitchRow
                  label="Furigana readings"
                  description="Show modern kana above kanji"
                  checked={showFurigana}
                  onToggle={onToggleFurigana}
                />
              )}
              {hasStudyAids && (
                <MobileSwitchRow
                  label="Gloss underlines"
                  description="Mark words with English glosses"
                  checked={showGlossHints}
                  onToggle={onToggleGlossHints}
                />
              )}
              <MobileSwitchRow
                label="Vertical Japanese (縦書き)"
                description="Single-column right-to-left layout"
                checked={verticalMode}
                onToggle={onToggleVerticalMode}
              />
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function MobileSwitchRow({
  icon,
  label,
  description,
  checked,
  onToggle,
}: {
  icon?: React.ReactNode;
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted/80"
    >
      <span className="flex min-w-0 items-center gap-2.5">
        {icon}
        <span className="min-w-0">
          <span className="block text-sm font-medium text-foreground">
            {label}
          </span>
          <span className="block text-xs text-muted-foreground">
            {description}
          </span>
        </span>
      </span>
      <span
        aria-hidden
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors",
          checked
            ? "border-primary bg-primary"
            : "border-border bg-muted-foreground/20",
        )}
      >
        <span
          className={cn(
            "inline-block size-3.5 rounded-full bg-background shadow-xs transition-transform",
            checked ? "translate-x-4" : "translate-x-0.5",
          )}
        />
      </span>
    </button>
  );
}

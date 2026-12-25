"use client";

import type * as React from "react";
import { SCRIPTURE_SIZES, type ScriptureFace } from "@/components/font-size";
import { FuriganaSelect } from "@/components/furigana-select";
import { ReadingTheme } from "@/components/reading-theme";
import { Button } from "@/components/ui/button";
import {
  isAnchorOutsidePress,
  Popover,
  PopoverContent,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export function FontSettingsPanel({
  open,
  onOpenChange,
  anchorRef,
  hasStudyAids,
  hasFurigana,
  hasEditions,
  step,
  onStep,
  face,
  onFace,
  showFurigana,
  unknownOnly,
  onUnknownOnly,
  onToggleFurigana,
  showGlossHints,
  onToggleGlossHints,
  verticalMode,
  onToggleVerticalMode,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchorRef: React.RefObject<HTMLElement | null>;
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
  const atMin = step <= 0;
  const atMax = step >= SCRIPTURE_SIZES.length - 1;

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen, eventDetails) => {
        if (
          !nextOpen &&
          isAnchorOutsidePress(eventDetails, anchorRef.current)
        ) {
          return;
        }
        onOpenChange(nextOpen);
      }}
    >
      <PopoverContent
        anchor={anchorRef}
        finalFocus={anchorRef}
        align="end"
        sideOffset={8}
        className="max-h-[var(--available-height)] w-76 gap-4 overflow-y-auto p-4"
      >
        <div>
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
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
              className="px-2.5"
              aria-label="Decrease text size"
              disabled={atMin}
              onClick={() => onStep(step - 1)}
            >
              <span aria-hidden className="text-xs leading-none">
                A−
              </span>
            </Button>
            <div
              className="flex flex-1 items-center justify-center gap-0.5"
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
                  className="flex h-7 min-w-6 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span
                    aria-hidden
                    className={cn(
                      "h-1.5 rounded-full transition-all",
                      index === step
                        ? "w-5 bg-primary"
                        : "w-1.5 bg-border hover:bg-muted-foreground/50",
                    )}
                  />
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              className="px-2.5"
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
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Typeface
          </p>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-muted p-0.5">
            <Button
              size="sm"
              className="h-auto py-2"
              variant={face === "serif" ? "default" : "ghost"}
              aria-pressed={face === "serif"}
              onClick={() => onFace("serif")}
            >
              <span className="font-serif">Serif</span>
            </Button>
            <Button
              size="sm"
              className="h-auto py-2"
              variant={face === "sans" ? "default" : "ghost"}
              aria-pressed={face === "sans"}
              onClick={() => onFace("sans")}
            >
              <span className="font-sans">Sans</span>
            </Button>
          </div>
          <p className="mt-1.5 text-[0.72rem] leading-relaxed text-muted-foreground">
            Furifont for Japanese paired with book serif/sans for English.
          </p>
        </div>

        <ReadingTheme onFace={onFace} />

        <div className="space-y-2 border-t border-border/80 pt-3">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Reading &amp; Study Aids
          </p>
          <SettingToggleRow
            label="Vertical Japanese (縦書き)"
            description="Read top to bottom, from right to left"
            checked={verticalMode}
            onToggle={onToggleVerticalMode}
          />
          {hasStudyAids && hasFurigana && (
            <FuriganaSelect
              showFurigana={showFurigana}
              unknownOnly={unknownOnly}
              onToggleFurigana={onToggleFurigana}
              onUnknownOnly={onUnknownOnly}
            />
          )}
          {hasStudyAids && (
            <SettingToggleRow
              label="Gloss underlines"
              description="Mark words with English glosses"
              checked={showGlossHints}
              onToggle={onToggleGlossHints}
            />
          )}
        </div>

        <div className="border-t border-border/80 pt-2.5 text-[0.7rem] leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground/80">Shortcuts:</span>{" "}
          <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.65rem]">
            j
          </kbd>
          /
          <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.65rem]">
            k
          </kbd>{" "}
          verse ·{" "}
          <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.65rem]">
            [
          </kbd>
          /
          <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.65rem]">
            ]
          </kbd>{" "}
          chapter ·{" "}
          <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.65rem]">
            /
          </kbd>{" "}
          search ·{" "}
          <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.65rem]">
            p
          </kbd>{" "}
          parallel
          {hasFurigana && (
            <>
              {" "}
              ·{" "}
              <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.65rem]">
                f
              </kbd>{" "}
              furigana
            </>
          )}
          {hasEditions && (
            <>
              {" "}
              ·{" "}
              <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.65rem]">
                e
              </kbd>{" "}
              edition
            </>
          )}{" "}
          ·{" "}
          <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.65rem]">
            ?
          </kbd>{" "}
          all
        </div>
      </PopoverContent>
    </Popover>
  );
}

function SettingToggleRow({
  label,
  description,
  checked,
  onToggle,
}: {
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
      className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted/70"
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-foreground">
          {label}
        </span>
        <span className="block text-xs text-muted-foreground">
          {description}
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

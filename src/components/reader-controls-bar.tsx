"use client";

import { ArrowClockwise, TextAlignLeft } from "@phosphor-icons/react/ssr";
import type * as React from "react";
import {
  type CompactEdition,
  type Edition,
  type Translation,
  translations,
} from "@/lib/chapter";
import { cn } from "@/lib/utils";

const editionMeta = {
  ...(process.env.NODE_ENV === "development"
    ? {
        kougo: {
          title: "Colloquial Japanese",
          shortTitle: "Kōgo",
          year: "1955",
          label: "口語訳",
        },
      }
    : {}),
  taisho: {
    title: "Taishō Revision",
    shortTitle: "Taishō",
    year: "1917",
    label: "大正改訳",
  },
  meiji: {
    title: "Meiji Translation",
    shortTitle: "Meiji",
    year: "1880",
    label: "明治元訳",
  },
} as const;

const selectorClass =
  "inline-flex rounded-lg border border-border/70 bg-muted/80 p-0.5";
const optionClass =
  "min-h-9 rounded-md px-2.5 text-sm font-medium transition-colors text-muted-foreground hover:text-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:shadow-xs sm:px-3";

export function TranslationSelector({
  translation,
  showEnglish,
  verticalMode,
  onPrefetchBsb,
  onSelectTranslation,
}: {
  translation: Translation;
  showEnglish: boolean;
  verticalMode: boolean;
  onPrefetchBsb: () => void;
  onSelectTranslation: (translation: Translation) => void;
}) {
  return (
    <div
      className={cn(selectorClass, "shrink-0")}
      role="group"
      aria-label="English translation"
    >
      {(Object.keys(translations) as Translation[]).map((id) => (
        <button
          key={id}
          type="button"
          className={cn(
            optionClass,
            verticalMode && "min-h-8 min-w-10 px-2 text-xs sm:px-2",
          )}
          aria-pressed={showEnglish && translation === id}
          title={translations[id]}
          onPointerEnter={id === "BSB" ? onPrefetchBsb : undefined}
          onClick={() => onSelectTranslation(id)}
        >
          {id}
        </button>
      ))}
    </div>
  );
}

export function TranslationStatus({
  showEnglish,
  translation,
  bsbError,
  bsbLoading,
  hasBsbChapter,
  verticalMode,
  onRetryBsb,
}: {
  showEnglish: boolean;
  translation: Translation;
  bsbError: boolean;
  bsbLoading: boolean;
  hasBsbChapter: boolean;
  verticalMode: boolean;
  onRetryBsb: () => void;
}) {
  if (!showEnglish) return null;

  if (bsbError && translation === "BSB") {
    return (
      <button
        type="button"
        onClick={onRetryBsb}
        className="inline-flex min-w-0 items-center gap-1 truncate text-xs font-medium text-destructive hover:underline"
      >
        <ArrowClockwise aria-hidden className="size-3 shrink-0" />
        BSB unavailable (showing KJV) — Retry
      </button>
    );
  }

  if (bsbLoading && translation === "BSB" && !hasBsbChapter) {
    return (
      <span role="status" className="text-xs text-muted-foreground">
        Loading BSB…
      </span>
    );
  }

  if (verticalMode) return null;

  return (
    <span className="hidden min-w-0 truncate text-sm text-muted-foreground md:inline">
      {translations[translation]}
    </span>
  );
}

function WritingDirectionToggle({
  verticalMode,
  onToggleVerticalMode,
  className,
}: {
  verticalMode: boolean;
  onToggleVerticalMode: () => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label="Japanese writing direction"
      className={cn(selectorClass, "print-hidden shrink-0", className)}
    >
      {[false, true].map((vertical) => (
        <button
          key={String(vertical)}
          type="button"
          aria-label={
            vertical
              ? "Vertical Japanese (縦書き)"
              : "Horizontal Japanese (横書き)"
          }
          aria-pressed={verticalMode === vertical}
          title={
            vertical ? "Read Japanese vertically" : "Read Japanese horizontally"
          }
          onClick={() => {
            if (verticalMode !== vertical) onToggleVerticalMode();
          }}
          className={cn(
            optionClass,
            "inline-flex w-10 items-center justify-center px-0 sm:px-0",
          )}
        >
          <TextAlignLeft
            aria-hidden
            className={cn("size-5", vertical && "rotate-90")}
          />
        </button>
      ))}
    </div>
  );
}

export function ReaderControlsBar({
  hasEditions,
  hasMeijiAlternative,
  editionIds,
  editionId,
  defaultEditionId,
  defaultEditionYear,
  edition,
  linkEdition,
  editionLoading,
  editionError,
  verticalMode,
  onPrefetchMeiji,
  onChooseEdition,
  onToggleVerticalMode,
  chapterPickerNav,
  translationSelector,
  translationStatus,
}: {
  hasEditions: boolean;
  hasMeijiAlternative: boolean;
  editionIds: readonly Edition["id"][];
  editionId: Edition["id"];
  defaultEditionId: Edition["id"];
  defaultEditionYear: string;
  edition: CompactEdition;
  linkEdition: Edition["id"] | undefined;
  editionLoading: boolean;
  editionError: boolean;
  verticalMode: boolean;
  onPrefetchMeiji: () => void;
  onChooseEdition: (id: Edition["id"]) => void;
  onToggleVerticalMode: () => void;
  chapterPickerNav: React.ReactNode;
  translationSelector: React.ReactNode;
  translationStatus: React.ReactNode;
}) {
  const currentEditionMeta = editionMeta[edition.id];

  return (
    <div className="reader-controls-bar flex max-[480px]:grid max-[480px]:grid-cols-[auto_auto] flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
      <div
        className={cn(
          "reader-ja-controls flex min-w-0 flex-wrap items-center gap-2",
          verticalMode ? "min-w-0" : "max-[480px]:contents md:pl-9",
        )}
      >
        {hasEditions ? (
          <div
            className={cn(selectorClass, "shrink-0")}
            role="group"
            aria-label="Japanese Bible edition"
          >
            {editionIds.map((id) => (
              <button
                key={id}
                type="button"
                className={optionClass}
                aria-pressed={id === editionId}
                aria-label={`${editionMeta[id]?.title} (${editionMeta[id]?.label}), ${id === defaultEditionId ? defaultEditionYear : editionMeta[id]?.year}`}
                onPointerEnter={
                  hasMeijiAlternative && id === "meiji"
                    ? onPrefetchMeiji
                    : undefined
                }
                onClick={() => onChooseEdition(id)}
              >
                {editionMeta[id]?.shortTitle}
              </button>
            ))}
          </div>
        ) : (
          <span className="shrink-0 text-sm font-medium">
            {currentEditionMeta?.shortTitle} {edition.year}
          </span>
        )}
        {!verticalMode && (
          <WritingDirectionToggle
            verticalMode={verticalMode}
            onToggleVerticalMode={onToggleVerticalMode}
            className="max-[480px]:col-span-full max-[480px]:row-start-2 max-[480px]:justify-self-center"
          />
        )}
        {editionError && editionId === "meiji" ? (
          <button
            type="button"
            onClick={onPrefetchMeiji}
            className="inline-flex min-w-0 items-center gap-1 truncate text-xs font-medium text-destructive hover:underline"
          >
            <ArrowClockwise aria-hidden className="size-3 shrink-0" />
            Meiji failed to load — Retry
          </button>
        ) : (
          <span
            className="hidden min-w-0 truncate text-sm text-muted-foreground lg:inline"
            lang="ja"
          >
            {editionLoading && linkEdition === "meiji"
              ? "読み込み中…"
              : edition.label}
            {hasEditions &&
              !(editionLoading && linkEdition === "meiji") &&
              ` (${edition.year})`}
          </span>
        )}
      </div>

      {verticalMode && chapterPickerNav}

      {verticalMode && (
        <WritingDirectionToggle
          verticalMode={verticalMode}
          onToggleVerticalMode={onToggleVerticalMode}
          className="reader-direction-controls"
        />
      )}

      {!verticalMode && (
        <div className="reader-en-controls flex min-w-0 items-center gap-3">
          {translationSelector}
          {translationStatus}
        </div>
      )}
    </div>
  );
}

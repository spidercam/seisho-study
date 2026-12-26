"use client";

import {
  ArrowClockwise,
  BookBookmark,
  CaretDown,
  CaretLeft,
  CaretRight,
  Check,
  Columns,
  List,
  MagnifyingGlass,
  TextAlignLeft,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { BookPages, BookVerseControls } from "@/components/book-pages";
import { FontSettings } from "@/components/font-size";
import type { ActiveGloss } from "@/components/gloss-popover";
import { PassageTools } from "@/components/passage-tools";
import { ReaderFooter } from "@/components/reader-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { BookLabel, VerseNavigator } from "@/components/verse-navigator";
import { VerseRow } from "@/components/verse-row";
import {
  alignBookSheet,
  findVerseAnchor,
  nearestVerse,
  restoreVerseInstant,
  useActiveVerse,
} from "@/hooks/use-active-verse";
import { useChapterAssets } from "@/hooks/use-chapter-assets";

import { useReadingHistory } from "@/hooks/use-reading-history";
import { useReadingPreferences } from "@/hooks/use-reading-preferences";
import type { Concordance } from "@/hooks/use-scripture-search";
import {
  type HighlightColor,
  useStudyLibrary,
} from "@/hooks/use-study-library";
import {
  bookTitle,
  type ChapterPageData,
  type ChapterTarget,
  type CompactToken,
  chapterHref,
  type Edition,
  expandGloss,
  type Gloss,
  type Translation,
  testamentFor,
  translations,
  verseHash,
} from "@/lib/chapter";
import { chapterKey } from "@/lib/reading-plans";
import { grammar, wordContext } from "@/lib/reading-tools";
import { withBasePath } from "@/lib/site";
import { cn } from "@/lib/utils";

const GlossPopover = lazy(() =>
  import("@/components/gloss-popover").then((mod) => ({
    default: mod.GlossPopover,
  })),
);

const ChapterPickerPanel = lazy(() =>
  import("@/components/chapter-picker-panel").then((mod) => ({
    default: mod.ChapterPickerPanel,
  })),
);

const SearchDialog = lazy(() =>
  import("@/components/search-dialog").then((mod) => ({
    default: mod.SearchDialog,
  })),
);

const StudyLibraryDialog = lazy(() =>
  import("@/components/study-library-dialog").then((mod) => ({
    default: mod.StudyLibraryDialog,
  })),
);

const ShortcutsDialog = lazy(() =>
  import("@/components/shortcuts-dialog").then((mod) => ({
    default: mod.ShortcutsDialog,
  })),
);

const MobileMenuDrawer = lazy(() =>
  import("@/components/mobile-menu-drawer").then((mod) => ({
    default: mod.MobileMenuDrawer,
  })),
);

function plainJapaneseText(tokens: readonly CompactToken[]): string {
  return tokens
    .map((token) => (typeof token === "string" ? token : token[0]))
    .join("");
}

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

export function Reader({ data }: { data: ChapterPageData }) {
  const {
    book,
    chapterNumber,
    chapterCount,
    hasEditions: hasMeijiAlternative,
    preview,
    previous,
    next,
  } = data;
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();

  const [range, setRange] = useState<{ start: number; end: number } | null>(
    null,
  );
  const [word, setWord] = useState<Concordance>();
  const [editionId, setEditionId] = useState<Edition["id"]>(data.edition.id);

  const [activeGloss, setActiveGloss] = useState<ActiveGloss | null>(null);
  const [glossPopoverMounted, setGlossPopoverMounted] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchMounted, setSearchMounted] = useState(false);
  const [searchInitialQuery, setSearchInitialQuery] = useState<
    string | undefined
  >(undefined);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryMounted, setLibraryMounted] = useState(false);
  const libraryTriggerRef = useRef<HTMLButtonElement>(null);

  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [shortcutsMounted, setShortcutsMounted] = useState(false);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileMenuMounted, setMobileMenuMounted] = useState(false);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);

  const [copyToast, setCopyToast] = useState<string | null>(null);
  const navTriggerRef = useRef<HTMLButtonElement>(null);

  const {
    bookmarks,
    savedWords,
    notes,
    highlights,
    completedChapters,
    activePlanId,
    known,
    toggleKnown,
    toggleBookmark,
    removeBookmark,
    toggleSavedWord,
    removeSavedWord,
    reviewSavedWord,
    saveNote,
    deleteNote,
    highlightRange,
    setHighlight,
    toggleChapterComplete,
    setActivePlan,
    exportBackupJson,
    importBackupJson,
  } = useStudyLibrary();

  const chapterBookmarkSet = useMemo(() => {
    const set = new Set<number>();
    for (const bm of bookmarks) {
      if (bm.book === book && bm.chapter === chapterNumber) {
        set.add(bm.verse);
      }
    }
    return set;
  }, [bookmarks, book, chapterNumber]);

  const chapterNoteMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const item of notes) {
      if (item.book === book && item.chapter === chapterNumber) {
        if (!item.end) map.set(item.verse, item.text);
      }
    }
    return map;
  }, [notes, book, chapterNumber]);

  const rangeNotes = useMemo(() => {
    const groups = new Map<number, { end: number; text: string }[]>();
    for (const n of notes) {
      if (n.book !== book || n.chapter !== chapterNumber || !n.end) continue;
      const group = groups.get(n.verse) ?? [];
      group.push({ end: n.end, text: n.text });
      groups.set(n.verse, group);
    }
    return groups;
  }, [notes, book, chapterNumber]);
  const chapterHighlightMap = useMemo(() => {
    const map = new Map<number, HighlightColor>();
    for (const item of highlights) {
      if (item.book === book && item.chapter === chapterNumber) {
        map.set(item.verse, item.color);
      }
    }
    return map;
  }, [highlights, book, chapterNumber]);

  const isChapterComplete = useMemo(
    () => completedChapters.includes(chapterKey(book, chapterNumber)),
    [completedChapters, book, chapterNumber],
  );

  const studyCount =
    bookmarks.length + savedWords.length + notes.length + highlights.length;

  const savedWordKeys = useMemo(
    () => new Set(savedWords.map((word) => word.key)),
    [savedWords],
  );

  const editionIds = useMemo(() => {
    const ids = [data.edition.id];
    if (hasMeijiAlternative) ids.push("meiji");
    if (preview) ids.push(preview.id);
    return ids;
  }, [data.edition.id, hasMeijiAlternative, preview]);
  const hasEditions = editionIds.length > 1;
  const linkEdition = editionId === data.edition.id ? undefined : editionId;
  const isPreviewEdition = Boolean(preview && editionId === preview.id);
  const previewGlosses = useMemo(() => {
    if (!preview?.glosses) return null;
    const expanded: Record<string, Gloss> = {};
    for (const [key, entry] of Object.entries(preview.glosses)) {
      expanded[key] = expandGloss(entry);
    }
    return expanded;
  }, [preview?.glosses]);
  const hasStudyAids = isPreviewEdition
    ? Boolean(previewGlosses)
    : data.hasStudyAids;

  const {
    meijiEdition,
    editionLoading,
    editionError,
    ensureMeiji,
    bsbChapter,
    bsbLoading,
    bsbError,
    ensureBsb,
    glosses,
    glossLoading,
    glossError,
    ensureGlosses,
  } = useChapterAssets({
    book,
    chapterNumber,
    hasEditions: hasMeijiAlternative,
    hasStudyAids: data.hasStudyAids,
    next,
    prefetchMeiji: linkEdition === "meiji",
  });

  const activeGlosses = isPreviewEdition ? previewGlosses : glosses;
  const activeGlossLoading = isPreviewEdition ? false : glossLoading;
  const activeGlossError = isPreviewEdition ? false : glossError;

  const edition =
    preview && editionId === preview.id
      ? preview
      : hasMeijiAlternative && editionId === "meiji" && meijiEdition
        ? meijiEdition
        : data.edition;

  const startRange = useCallback((start: number, end = start) => {
    setRange({ start, end });
  }, []);
  const selectedRange = useMemo(() => {
    if (!range) return null;
    const matches = edition.paragraphs
      .flat()
      .filter((v) => v.n <= range.end && (v.end ?? v.n) >= range.start);
    const last = matches.at(-1);
    return last ? { start: matches[0].n, end: last.end ?? last.n } : null;
  }, [range, edition]);
  const grammarEntry = activeGloss?.glossKey.startsWith("grammar:")
    ? grammar[activeGloss.glossKey.slice(8)]
    : undefined;
  const glossEntry =
    grammarEntry ?? (activeGloss && activeGlosses?.[activeGloss.glossKey]);
  const totalVerses = data.kjv.length;

  const {
    pendingVerseRef,
    progressBarRef,
    activeVerseRef,
    activeVerseStore,
    setActiveVerseImperative,
    jumpToVerse,
  } = useActiveVerse({
    book,
    chapterNumber,
    editionId: edition.id,
    totalVerses,
  });

  const snapshotVerse = useCallback(() => {
    pendingVerseRef.current = nearestVerse();
  }, [pendingVerseRef]);

  const clearGloss = useCallback(() => {
    setActiveGloss(null);
  }, []);

  const {
    fontStep,
    fontFace,
    translation,
    showEnglish,
    animationsReady,
    unknownOnly,
    toggleUnknownOnly,
    furiganaEnabled,
    showGlossHints,
    verticalMode,
    changeFontStep,
    changeFontFace,
    toggleEnglish,
    chooseTranslation,
    toggleFurigana,
    toggleGlossHints,
    toggleVerticalMode,
  } = useReadingPreferences({
    onBeforeLayoutChange: snapshotVerse,
    onClearGloss: clearGloss,
  });

  const articleRef = useRef<HTMLElement>(null);
  const [actions, setActions] = useState<HTMLDivElement | null>(null);
  const [details, setDetails] = useState<HTMLDivElement | null>(null);
  // Print the usual parallel rows without maintaining a second set of
  // hidden translations inside the paginated Japanese text.
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    if (!verticalMode) return;
    const start = () => flushSync(() => setPrinting(true));
    const end = () => setPrinting(false);
    window.addEventListener("beforeprint", start);
    window.addEventListener("afterprint", end);
    return () => {
      window.removeEventListener("beforeprint", start);
      window.removeEventListener("afterprint", end);
    };
  }, [verticalMode]);
  const bookView = useMemo(
    () =>
      verticalMode && !printing
        ? { store: activeVerseStore, actions, details }
        : undefined,
    [verticalMode, printing, activeVerseStore, actions, details],
  );
  useReadingHistory({
    book,
    chapterNumber,
    getActiveVerse: activeVerseStore.get,
  });

  const hasFurigana = useMemo(
    () =>
      edition.paragraphs.some((paragraph) =>
        paragraph.some((verse) =>
          verse.t.some((token) => Array.isArray(token) && token.length === 3),
        ),
      ),
    [edition],
  );
  const showFurigana = hasFurigana && furiganaEnabled;

  const verseRanges = useMemo(
    () =>
      edition.paragraphs.flatMap((paragraph) =>
        paragraph.map((verse) => ({
          start: verse.n,
          end: verse.end ?? verse.n,
        })),
      ),
    [edition.paragraphs],
  );

  const english = translation === "BSB" && bsbChapter ? bsbChapter : data.kjv;

  // Reset active gloss when navigating between chapters
  useEffect(() => {
    setActiveGloss(null);
  }, [book, chapterNumber]);

  // Load BSB whenever translation is BSB (including across chapter navigations)
  useEffect(() => {
    if (translation === "BSB") ensureBsb();
  }, [translation, ensureBsb]);

  // Sync edition query param, verse hash, and popover state across chapters & history
  useEffect(() => {
    let hashRaf = 0;

    const syncFromLocation = (fromHistory = false) => {
      const requestedEdition = new URLSearchParams(window.location.search).get(
        "ed",
      );
      if (preview && requestedEdition === preview.id) {
        setEditionId(preview.id);
      } else if (hasMeijiAlternative && requestedEdition === "meiji") {
        setEditionId("meiji");
        ensureMeiji();
      } else {
        setEditionId(data.edition.id);
      }

      if (window.location.hash === "#review") {
        setLibraryMounted(true);
        setLibraryOpen(true);
      }
      const hashMatch = window.location.hash.match(/^#v(\d+)(?:-(\d+))?$/);
      const start = Number(hashMatch?.[1]),
        end = Number(hashMatch?.[2]);
      setRange(
        start >= 1 && end > start && end <= totalVerses ? { start, end } : null,
      );
      if (hashMatch) {
        const requestedVerse = Number(hashMatch[1]);
        if (requestedVerse >= 1 && requestedVerse <= totalVerses) {
          pendingVerseRef.current = requestedVerse;
          setActiveVerseImperative(requestedVerse);
          if (hashRaf) cancelAnimationFrame(hashRaf);
          hashRaf = requestAnimationFrame(() => {
            hashRaf = 0;
            if (pendingVerseRef.current === requestedVerse) {
              pendingVerseRef.current = undefined;
              restoreVerseInstant(requestedVerse);
            }
          });
          return;
        }
      }

      if (fromHistory) setActiveVerseImperative(1);
    };

    const onHistoryChange = () => syncFromLocation(true);

    setActiveGloss(null);
    syncFromLocation();
    window.addEventListener("popstate", onHistoryChange);
    window.addEventListener("hashchange", onHistoryChange);
    return () => {
      if (hashRaf) cancelAnimationFrame(hashRaf);
      window.removeEventListener("popstate", onHistoryChange);
      window.removeEventListener("hashchange", onHistoryChange);
    };
  }, [
    book,
    chapterNumber,
    data.edition.id,
    ensureMeiji,
    hasMeijiAlternative,
    preview,
    pendingVerseRef,
    setActiveVerseImperative,
    totalVerses,
  ]);

  // Preserve reading position across typography/edition/layout changes
  const toggleBook = () => {
    toggleVerticalMode();
    // A deliberate switch into vertical mode should bring the translation
    // into view too. Do not scroll past the chapter heading on initial load.
    if (!verticalMode) pendingVerseRef.current ??= activeVerseRef.current;
  };
  const previousVertical = useRef(verticalMode);
  useLayoutEffect(() => {
    const leavingBook = previousVertical.current && !verticalMode;
    previousVertical.current = verticalMode;
    const verse = pendingVerseRef.current;
    if (!verse) return;
    pendingVerseRef.current = undefined;
    // Inline columns leave stale intrinsic sizes when the rows become a
    // grid again. Lay them out once before restoring the scroll position.
    const article = articleRef.current;
    if (leavingBook && article) {
      article.setAttribute("data-reflow", "");
      requestAnimationFrame(() => article.removeAttribute("data-reflow"));
    }
    restoreVerseInstant(verse);
  }, [
    unknownOnly,
    fontStep,
    fontFace,
    edition.id,
    showFurigana,
    showEnglish,
    verticalMode,
    pendingVerseRef,
  ]);

  const chooseEdition = useCallback(
    (nextId: Edition["id"]) => {
      if (nextId === editionId) return;
      pendingVerseRef.current = nearestVerse();
      setActiveGloss(null);
      setEditionId(nextId);
      if (hasMeijiAlternative && nextId === "meiji" && !meijiEdition)
        ensureMeiji();
      const url = new URL(window.location.href);
      if (nextId === data.edition.id) {
        url.searchParams.delete("ed");
      } else {
        url.searchParams.set("ed", nextId);
      }
      window.history.replaceState(
        null,
        "",
        url.pathname + url.search + url.hash,
      );
    },
    [
      data.edition.id,
      hasMeijiAlternative,
      editionId,
      ensureMeiji,
      meijiEdition,
      pendingVerseRef,
    ],
  );

  const handleSelectTranslation = useCallback(
    (nextTr: Translation) => {
      chooseTranslation(nextTr, ensureBsb);
    },
    [chooseTranslation, ensureBsb],
  );

  // Single delegated click handler for all clickable kanji tokens in the chapter
  const handleArticleClick = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      // Allow text selection/copying without opening a gloss popover
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && selection.toString().trim()) {
        return;
      }
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        ".gloss-token[data-g]",
      );
      if (!target) return;
      const glossKey = target.dataset.g;
      if (!glossKey) return;
      const verseAttr = target.closest<HTMLElement>("[data-verse-anchor]")
        ?.dataset.verseAnchor;
      const verseNum = verseAttr ? Number(verseAttr) : activeVerseRef.current;

      setGlossPopoverMounted(true);
      if (!isPreviewEdition && !glosses && !glossLoading) ensureGlosses();

      setActiveGloss((prev) =>
        prev?.anchor === target
          ? null
          : {
              anchor: target,
              glossKey,
              ruby: target.dataset.r || undefined,
              verse: Number.isInteger(verseNum) ? verseNum : undefined,
            },
      );
    },
    [activeVerseRef, ensureGlosses, glossLoading, glosses, isPreviewEdition],
  );

  const handleToggleBookmark = useCallback(
    (verseNumber: number, snippet: string) => {
      toggleBookmark({
        book,
        chapter: chapterNumber,
        verse: verseNumber,
        snippet,
      });
    },
    [book, chapterNumber, toggleBookmark],
  );

  const handleSaveNote = useCallback(
    (verseNumber: number, text: string, snippet: string) => {
      saveNote({
        book,
        chapter: chapterNumber,
        verse: verseNumber,
        text,
        snippet,
      });
    },
    [book, chapterNumber, saveNote],
  );

  const handleSetHighlight = useCallback(
    (verseNumber: number, color: HighlightColor | null, snippet: string) => {
      setHighlight({
        book,
        chapter: chapterNumber,
        verse: verseNumber,
        color,
        snippet,
      });
    },
    [book, chapterNumber, setHighlight],
  );

  const handleFindOccurrences = (term: string) => {
    if (activeGloss && glossEntry && !grammarEntry && !isPreviewEdition) {
      setWord({
        lemma: term,
        dictionaryReading: glossEntry.reading,
        reading: activeGloss.ruby || glossEntry.reading,
        spelling: activeGloss.anchor.dataset.surface || term,
      });
    }
    setActiveGloss(null);
    setSearchInitialQuery(term);
    setSearchMounted(true);
    setSearchOpen(true);
  };

  const copyActiveVerse = useCallback(() => {
    const activeNum = activeVerseRef.current;
    const allVerses = edition.paragraphs.flat();
    const verse =
      allVerses.find((v) => activeNum >= v.n && activeNum <= (v.end ?? v.n)) ??
      allVerses[0];
    if (!verse) return;

    const verseEnd = verse.end ?? verse.n;
    const verseLabel = verse.end ? `${verse.n}–${verse.end}` : String(verse.n);
    const jaText = plainJapaneseText(verse.t);
    const enText = Array.from(
      { length: verseEnd - verse.n + 1 },
      (_, idx) => english[verse.n + idx - 1] || "[Omitted in BSB]",
    ).join(" ");
    const url = `${window.location.origin}${withBasePath(chapterHref(book, chapterNumber, linkEdition))}${verseHash(verse.n)}`;
    const lines = [
      `${book} ${chapterNumber}:${verseLabel}`,
      jaText,
      showEnglish ? `${enText} (${translation})` : "",
      url,
    ].filter(Boolean);

    navigator.clipboard
      ?.writeText(lines.join("\n"))
      .then(() => {
        setCopyToast(`Copied ${book} ${chapterNumber}:${verseLabel}`);
      })
      .catch(() => {});
  }, [
    activeVerseRef,
    book,
    chapterNumber,
    edition.paragraphs,
    english,
    linkEdition,
    showEnglish,
    translation,
  ]);

  useEffect(() => {
    if (!copyToast) return;
    const timer = window.setTimeout(() => setCopyToast(null), 1800);
    return () => window.clearTimeout(timer);
  }, [copyToast]);

  // Keyboard shortcuts for verse-by-verse and chapter-by-chapter reading
  useLayoutEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.isComposing ||
        (event.target instanceof Element &&
          event.target.closest('[role="menu"]:not([data-ending-style])')) ||
        document.querySelector(
          '[role="menu"][data-open]:not([data-ending-style])',
        )
      )
        return;

      // Cmd/Ctrl+K opens full-text search from anywhere
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setSearchMounted(true);
        setSearchOpen(true);
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable ||
          target.closest('[data-slot="popover-content"][data-open]') ||
          target.closest('[role="dialog"][data-open]'))
      ) {
        return;
      }

      if (event.key === "j" || event.key === "k") {
        event.preventDefault();
        setActiveGloss(null);
        const current = activeVerseRef.current;
        const currentIndex = verseRanges.findIndex(
          (range) => current >= range.start && current <= range.end,
        );
        const delta = event.key === "j" ? 1 : -1;
        const targetIndex =
          currentIndex === -1
            ? 0
            : Math.max(
                0,
                Math.min(verseRanges.length - 1, currentIndex + delta),
              );
        const targetRange = verseRanges[targetIndex];
        if (targetRange) {
          jumpToVerse(targetRange.start);
          findVerseAnchor(targetRange.start)
            ?.querySelector<HTMLButtonElement>(".ja-verse-mark .verse-mark")
            ?.focus({ preventScroll: true });
        }
      } else if (event.key === "[" && previous) {
        event.preventDefault();
        router.push(chapterHref(previous.book, previous.chapter, linkEdition));
      } else if (event.key === "]" && next) {
        event.preventDefault();
        router.push(chapterHref(next.book, next.chapter, linkEdition));
      } else if (event.key === "/") {
        event.preventDefault();
        setSearchMounted(true);
        setSearchOpen(true);
      } else if (event.key === "g") {
        event.preventDefault();
        navTriggerRef.current?.click();
      } else if (event.key === "c") {
        event.preventDefault();
        copyActiveVerse();
      } else if (event.key === "v") {
        event.preventDefault();
        setLibraryMounted(true);
        setLibraryOpen(true);
      } else if (event.key === "t") {
        event.preventDefault();
        setTheme(resolvedTheme === "dark" ? "light" : "dark");
      } else if (event.key === "?") {
        event.preventDefault();
        setShortcutsMounted(true);
        setShortcutsOpen(true);
      } else if (event.key === "p") {
        event.preventDefault();
        toggleEnglish();
      } else if (hasFurigana && event.key === "f") {
        event.preventDefault();
        toggleFurigana();
      } else if (hasEditions && event.key === "e") {
        event.preventDefault();
        chooseEdition(
          editionIds[(editionIds.indexOf(editionId) + 1) % editionIds.length],
        );
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeVerseRef,
    chooseEdition,
    copyActiveVerse,
    editionId,
    editionIds,
    hasEditions,
    hasFurigana,
    jumpToVerse,
    next,
    linkEdition,
    previous,
    resolvedTheme,
    router,
    setTheme,
    toggleEnglish,
    toggleFurigana,
    verseRanges,
  ]);

  const currentEditionMeta = editionMeta[edition.id];
  const handleSelectVerse = useCallback(
    (v: number) => {
      setRange(null);
      jumpToVerse(v, true);
    },
    [jumpToVerse],
  );

  const parallelLabel = translations[translation];

  const translationSelector = (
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
          onPointerEnter={id === "BSB" ? ensureBsb : undefined}
          onClick={() => handleSelectTranslation(id)}
        >
          {id}
        </button>
      ))}
    </div>
  );
  const translationStatus =
    showEnglish &&
    (bsbError && translation === "BSB" ? (
      <button
        type="button"
        onClick={ensureBsb}
        className="inline-flex min-w-0 items-center gap-1 truncate text-xs font-medium text-destructive hover:underline"
      >
        <ArrowClockwise aria-hidden className="size-3 shrink-0" />
        BSB unavailable (showing KJV) — Retry
      </button>
    ) : bsbLoading && translation === "BSB" && !bsbChapter ? (
      <span role="status" className="text-xs text-muted-foreground">
        Loading BSB…
      </span>
    ) : (
      !verticalMode && (
        <span className="hidden min-w-0 truncate text-sm text-muted-foreground md:inline">
          {translations[translation]}
        </span>
      )
    ));

  const chapterPickerNav = (
    <nav
      aria-label="Choose a chapter"
      className={cn(
        "reader-chapter-picker print-hidden flex items-center justify-center gap-2 sm:gap-3",
        !verticalMode && "mt-3 sm:mt-4",
      )}
    >
      <ChapterArrow
        direction="previous"
        target={previous}
        linkEdition={linkEdition}
      />
      <ChapterPicker
        book={book}
        chapter={chapterNumber}
        count={chapterCount}
        linkEdition={linkEdition}
        compact={verticalMode}
      />
      <ChapterArrow direction="next" target={next} linkEdition={linkEdition} />
    </nav>
  );

  return (
    <div className="min-h-screen">
      <a
        href="#scripture-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-md"
      >
        Skip to scripture
      </a>

      {/* Sticky editorial header */}
      <header className="sticky top-0 z-30 border-b border-border/75 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
          {/* Left: Title + live synced chapter/verse navigator */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="hidden shrink-0 items-baseline gap-2 whitespace-nowrap transition-opacity hover:opacity-80 sm:flex"
              title="Seisho Study — Home"
            >
              <span className="font-en-serif text-base font-medium text-foreground">
                Seisho Study
              </span>
              <span className="text-border" aria-hidden>
                /
              </span>
            </Link>

            <VerseNavigator
              chapterCount={chapterCount}
              book={book}
              chapterNumber={chapterNumber}
              activeVerseStore={activeVerseStore}
              linkEdition={linkEdition}
              onSelectVerse={handleSelectVerse}
              buttonRef={navTriggerRef}
            />
          </div>

          {/* Right: Search + desktop tools + mobile hamburger menu */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button
              ref={searchTriggerRef}
              variant="outline"
              size="icon"
              className="size-10 sm:size-8.5"
              aria-label="Search Japanese or English scripture"
              title="Search scripture (/ or ⌘K)"
              onPointerEnter={() => setSearchMounted(true)}
              onClick={() => {
                setSearchMounted(true);
                setSearchOpen(true);
              }}
            >
              <MagnifyingGlass aria-hidden className="size-4 sm:size-3.5" />
            </Button>

            <div className="hidden items-center gap-2 sm:flex">
              <Button
                ref={libraryTriggerRef}
                variant="outline"
                size="icon"
                className="relative size-8.5"
                aria-label="Study library — bookmarks, vocabulary, and offline books"
                title="Study library (v)"
                onPointerEnter={() => setLibraryMounted(true)}
                onClick={() => {
                  setLibraryMounted(true);
                  setLibraryOpen(true);
                }}
              >
                <BookBookmark aria-hidden className="size-3.5" />
                {studyCount > 0 && (
                  <span
                    aria-hidden
                    className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[0.6rem] font-semibold text-primary-foreground tabular-nums"
                  >
                    {studyCount}
                  </span>
                )}
              </Button>

              <Button
                variant="outline"
                size="sm"
                aria-pressed={showEnglish}
                aria-label={`${showEnglish ? "Hide" : "Show"} ${parallelLabel} parallel column`}
                title={`${showEnglish ? "Hide" : "Show"} parallel column (p)`}
                className="parallel-toggle h-8.5 gap-1.5 px-2.5 text-xs font-medium"
                onClick={toggleEnglish}
              >
                <Columns aria-hidden className="size-3.5" />
                <span>Parallel</span>
              </Button>

              <FontSettings
                hasStudyAids={hasStudyAids}
                hasFurigana={hasFurigana}
                hasEditions={hasEditions}
                step={fontStep}
                onStep={changeFontStep}
                face={fontFace}
                onFace={changeFontFace}
                showFurigana={showFurigana}
                unknownOnly={unknownOnly}
                onUnknownOnly={() => {
                  snapshotVerse();
                  toggleUnknownOnly();
                }}
                onToggleFurigana={toggleFurigana}
                showGlossHints={showGlossHints}
                onToggleGlossHints={toggleGlossHints}
                verticalMode={verticalMode}
                onToggleVerticalMode={toggleBook}
              />

              <ThemeToggle />
            </div>

            <Button
              ref={mobileMenuTriggerRef}
              variant="outline"
              size="icon"
              className="relative size-10 sm:hidden"
              aria-label="Open reader menu"
              aria-expanded={mobileMenuOpen}
              aria-haspopup="dialog"
              onPointerEnter={() => setMobileMenuMounted(true)}
              onClick={() => {
                setMobileMenuMounted(true);
                setMobileMenuOpen(true);
              }}
            >
              <List aria-hidden className="size-4.5" />
              {studyCount > 0 && (
                <span
                  aria-hidden
                  className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary"
                />
              )}
            </Button>
          </div>
        </div>

        {/* Reading progress hairline */}
        <div className="h-[2px] w-full bg-transparent" aria-hidden>
          <div
            ref={progressBarRef}
            className={cn(
              "reader-progress h-full w-full bg-primary/70 will-change-transform",
              verticalMode ? "origin-right" : "origin-left",
            )}
            style={{ transform: "scaleX(0)" }}
          />
        </div>
      </header>

      <div className="reader-stage nami">
        <main
          id="scripture-content"
          data-animate={animationsReady ? "true" : "false"}
          className="reader-main mx-auto px-3 pt-5 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-6 sm:pb-24"
        >
          <section className="reader-chapter-header text-center">
            <p className="reader-testament mb-2 text-xs font-medium tracking-widest text-muted-foreground uppercase sm:mb-3">
              {testamentFor(book).name}
            </p>
            <h1 className="reader-chapter-title flex flex-col items-center gap-2 sm:gap-3">
              <span
                lang="ja"
                className="scripture-heading flex items-center gap-3 text-base tracking-[0.1em] text-muted-foreground sm:text-lg"
              >
                {edition.book}
              </span>{" "}
              <span className="max-w-full min-[961px]:max-w-[43cqi] font-en-serif text-2xl leading-[1.1] tracking-tight text-balance sm:text-4xl sm:leading-[1.06]">
                {bookTitle(book)}
              </span>{" "}
              <span className="sr-only">Chapter {chapterNumber}</span>
            </h1>

            {!verticalMode && chapterPickerNav}
            {data.hasStudyAids && (
              <p
                aria-hidden={!hasStudyAids || undefined}
                className={cn(
                  "reader-study-hint print-hidden mt-3 text-xs leading-relaxed text-balance text-muted-foreground",
                  !hasStudyAids && "pointer-events-none invisible select-none",
                )}
              >
                {verticalMode
                  ? "Tap a verse to follow it below · Tap a word for its gloss"
                  : "Tap a kanji for its English gloss"}
              </p>
            )}
          </section>

          <div className="mt-4">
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
                        aria-label={`${editionMeta[id]?.title} (${editionMeta[id]?.label}), ${id === data.edition.id ? data.edition.year : editionMeta[id]?.year}`}
                        onPointerEnter={
                          hasMeijiAlternative && id === "meiji"
                            ? ensureMeiji
                            : undefined
                        }
                        onClick={() => chooseEdition(id)}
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
                  <div
                    role="group"
                    aria-label="Japanese writing direction"
                    className={cn(
                      selectorClass,
                      "print-hidden shrink-0 max-[480px]:col-span-full max-[480px]:row-start-2 max-[480px]:justify-self-center",
                    )}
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
                          vertical
                            ? "Read Japanese vertically"
                            : "Read Japanese horizontally"
                        }
                        onClick={() => {
                          if (verticalMode !== vertical) toggleBook();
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
                )}
                {editionError && editionId === "meiji" ? (
                  <button
                    type="button"
                    onClick={ensureMeiji}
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
                <div
                  role="group"
                  aria-label="Japanese writing direction"
                  className={cn(
                    selectorClass,
                    "reader-direction-controls print-hidden shrink-0",
                  )}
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
                        vertical
                          ? "Read Japanese vertically"
                          : "Read Japanese horizontally"
                      }
                      onClick={() => {
                        if (verticalMode !== vertical) toggleBook();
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
              )}

              {!verticalMode && (
                <div className="reader-en-controls flex min-w-0 items-center gap-3">
                  {translationSelector}
                  {translationStatus}
                </div>
              )}
            </div>

            {process.env.NODE_ENV === "development" &&
              preview &&
              edition === preview && (
                <div className="mt-3 text-sm text-muted-foreground">
                  <p>
                    Development preview · <span lang="ja">口語訳</span> (1955) ·{" "}
                    <a className="underline" href="https://ekotoba.org/">
                      eKotoba
                    </a>
                  </p>
                  {preview.note && <p>{preview.note}</p>}
                  {preview.heading && (
                    <p className="mt-3 scripture-heading" lang="ja">
                      {showFurigana && preview.headingTokens
                        ? preview.headingTokens.map((token, index) => {
                            if (typeof token === "string") return token;
                            const [surface, key, reading] = token;
                            return reading &&
                              !(unknownOnly && known.has(key)) ? (
                              <ruby key={index}>
                                {surface}
                                <rt>{reading}</rt>
                              </ruby>
                            ) : (
                              surface
                            );
                          })
                        : preview.heading}
                    </p>
                  )}
                </div>
              )}
            {selectedRange && (
              <PassageTools
                key={`${book}-${chapterNumber}-${selectedRange.start}-${selectedRange.end}`}
                book={book}
                chapter={chapterNumber}
                edition={linkEdition}
                verses={edition.paragraphs.flat()}
                {...selectedRange}
                english={english}
                translation={bsbChapter ? translation : "KJV"}
                note={
                  notes.find(
                    (n) =>
                      n.book === book &&
                      n.chapter === chapterNumber &&
                      n.verse === selectedRange.start &&
                      (n.end ?? n.verse) === selectedRange.end,
                  )?.text
                }
                onEnd={(end) => setRange({ ...selectedRange, end })}
                onSave={(text, snippet) =>
                  saveNote({
                    book,
                    chapter: chapterNumber,
                    verse: selectedRange.start,
                    end:
                      selectedRange.end > selectedRange.start
                        ? selectedRange.end
                        : undefined,
                    text,
                    snippet,
                  })
                }
                onHighlight={(rows, color) =>
                  highlightRange(book, chapterNumber, rows, color)
                }
                onClose={() => {
                  setRange(null);
                  if (location.hash.includes("-"))
                    history.replaceState(
                      history.state,
                      "",
                      location.pathname +
                        location.search +
                        verseHash(selectedRange.start),
                    );
                }}
              />
            )}
            <div className={verticalMode ? "book-sheet" : undefined}>
              {(() => {
                const articleElement = (
                  /* Verse-by-Verse Reader (delegated gloss clicks, continuous DOM) */
                  /* biome-ignore lint/a11y/useKeyWithClickEvents: delegates clicks from focusable child <button class="gloss-token"> elements */
                  <article
                    ref={articleRef}
                    onClickCapture={
                      verticalMode
                        ? (event) => {
                            const row = (
                              event.target as Element
                            ).closest<HTMLElement>("[data-verse-anchor]");
                            if (row && window.getSelection()?.isCollapsed) {
                              alignBookSheet(event.currentTarget);
                              setActiveVerseImperative(
                                Number(row.dataset.verseAnchor),
                              );
                            }
                          }
                        : undefined
                    }
                    className={cn(
                      "scripture-article mt-2 sm:mt-3",
                      !hasFurigana && "edition-no-furigana",
                    )}
                    onPointerEnter={() => {
                      if (!isPreviewEdition && !glosses && !glossLoading)
                        ensureGlosses();
                    }}
                    onPointerDown={() => {
                      if (!isPreviewEdition && !glosses && !glossLoading)
                        ensureGlosses();
                    }}
                    onClick={handleArticleClick}
                  >
                    <div className="book-flow" lang="ja">
                      {edition.paragraphs.map((paragraph, paragraphIndex) => (
                        <section
                          key={`${edition.id}-p-${paragraphIndex}`}
                          className={cn(paragraphIndex > 0 && "mt-3 sm:mt-4")}
                        >
                          <div className="space-y-1">
                            {paragraph.map((verse) => (
                              <VerseRow
                                key={verse.n}
                                book={book}
                                chapterNumber={chapterNumber}
                                linkEdition={linkEdition}
                                bookView={bookView}
                                verse={verse}
                                editionId={edition.id}
                                known={unknownOnly ? known : undefined}
                                rangeNotes={rangeNotes.get(verse.n)}
                                onRange={startRange}
                                selected={
                                  !!selectedRange &&
                                  verse.n >= selectedRange.start &&
                                  verse.n <= selectedRange.end
                                }
                                showEnglish={showEnglish}
                                translation={translation}
                                english={english}
                                glosses={hasStudyAids ? activeGlosses : null}
                                activeGlossKey={
                                  activeGloss?.verse === verse.n
                                    ? activeGloss.glossKey
                                    : undefined
                                }
                                bookmarked={chapterBookmarkSet.has(verse.n)}
                                highlightColor={chapterHighlightMap.get(
                                  verse.n,
                                )}
                                noteText={chapterNoteMap.get(verse.n)}
                                onToggleBookmark={handleToggleBookmark}
                                onSaveNote={handleSaveNote}
                                onSetHighlight={handleSetHighlight}
                                onJumpToVerse={jumpToVerse}
                              />
                            ))}
                          </div>
                        </section>
                      ))}
                    </div>
                  </article>
                );

                return verticalMode ? (
                  <BookPages
                    article={articleRef}
                    progress={progressBarRef}
                    store={activeVerseStore}
                    select={setActiveVerseImperative}
                    clearGloss={clearGloss}
                    title={edition.book}
                    chapter={chapterNumber}
                    edition={edition.id}
                    linkEdition={linkEdition}
                    nextChapter={next}
                  >
                    {articleElement}
                  </BookPages>
                ) : (
                  articleElement
                );
              })()}
              {verticalMode && (
                <div className="book-foot print-hidden">
                  <BookVerseControls
                    ranges={verseRanges}
                    jump={jumpToVerse}
                    store={activeVerseStore}
                    book={book}
                    chapter={chapterNumber}
                    translationSelector={translationSelector}
                  >
                    <div ref={setActions} />
                  </BookVerseControls>
                  <div className="book-details" ref={setDetails} />
                  {translationStatus && (
                    <div className="col-span-full mt-1 flex justify-center">
                      {translationStatus}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Chapter Navigation (spans across book boundaries) */}
          <nav
            aria-label="Chapter navigation"
            className={cn(
              "print-hidden flex items-center justify-between gap-1",
              verticalMode ? "mt-7" : "mt-14 border-t border-border/80 pt-8",
            )}
          >
            {previous ? (
              <Link
                href={chapterHref(previous.book, previous.chapter, linkEdition)}
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-11 gap-1 px-2 sm:gap-2 sm:px-4",
                )}
              >
                <CaretLeft
                  aria-hidden
                  className="size-4 text-muted-foreground"
                />
                <span className="flex items-baseline gap-1.5">
                  <span className="max-[420px]:sr-only text-[0.65rem] tracking-wider text-muted-foreground uppercase">
                    Previous
                  </span>
                  <span className="font-serif text-sm font-medium">
                    <BookLabel book={previous.book} /> {previous.chapter}
                  </span>
                </span>
              </Link>
            ) : (
              <div />
            )}

            <button
              type="button"
              onClick={() => toggleChapterComplete(book, chapterNumber)}
              aria-pressed={isChapterComplete}
              className={cn(
                "inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                isChapterComplete
                  ? "border-primary/45 bg-primary/10 text-primary hover:bg-primary/15"
                  : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
              )}
            >
              <Check
                aria-hidden
                className={cn("size-3.5", !isChapterComplete && "opacity-45")}
              />
              <span>
                {isChapterComplete ? "Chapter read" : "Mark chapter read"}
              </span>
            </button>

            {next ? (
              <Link
                href={chapterHref(next.book, next.chapter, linkEdition)}
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-11 gap-1 px-2 sm:gap-2 sm:px-4",
                )}
              >
                <span className="flex items-baseline gap-1.5">
                  <span className="max-[420px]:sr-only text-[0.65rem] tracking-wider text-muted-foreground uppercase">
                    Next
                  </span>
                  <span className="font-serif text-sm font-medium">
                    <BookLabel book={next.book} /> {next.chapter}
                  </span>
                </span>
                <CaretRight
                  aria-hidden
                  className="size-4 text-muted-foreground"
                />
              </Link>
            ) : (
              <div />
            )}
          </nav>

          {/* Lazy-Loaded Delegated Gloss Popover */}
          {glossPopoverMounted && (
            <Suspense fallback={null}>
              <GlossPopover
                active={activeGloss}
                gloss={glossEntry ?? undefined}
                known={!!activeGloss && known.has(activeGloss.glossKey)}
                onKnown={
                  activeGloss?.ruby
                    ? () => toggleKnown(activeGloss.glossKey)
                    : undefined
                }
                loading={activeGlossLoading || !activeGlosses}
                error={activeGlossError}
                fontFace={fontFace}
                verticalMode={verticalMode}
                isSaved={
                  activeGloss ? savedWordKeys.has(activeGloss.glossKey) : false
                }
                onToggleSave={
                  activeGloss && glossEntry && !grammarEntry
                    ? () =>
                        toggleSavedWord(activeGloss.glossKey, glossEntry, {
                          book,
                          chapter: chapterNumber,
                          verse: activeGloss.verse ?? activeVerseRef.current,
                          edition: edition.id,
                          context: wordContext(
                            edition.paragraphs
                              .flat()
                              .find(
                                (v) =>
                                  v.n <= (activeGloss.verse ?? 1) &&
                                  (v.end ?? v.n) >= (activeGloss.verse ?? 1),
                              ),
                            activeGloss.glossKey,
                          ),
                        })
                    : undefined
                }
                onFindOccurrences={handleFindOccurrences}
                onRetry={ensureGlosses}
                onClose={() => setActiveGloss(null)}
              />
            </Suspense>
          )}

          {/* Lazy-Loaded Full-Text Search Dialog */}
          {searchMounted && (
            <Suspense fallback={null}>
              <SearchDialog
                open={searchOpen}
                onClose={() => {
                  setSearchOpen(false);
                  setSearchInitialQuery(undefined);
                  setWord(undefined);
                }}
                triggerRef={searchTriggerRef}
                currentBook={book}
                currentChapter={chapterNumber}
                preferMeiji={linkEdition === "meiji"}
                activeTranslation={translation}
                word={word}
                initialQuery={searchInitialQuery}
                onSelectVerse={handleSelectVerse}
              />
            </Suspense>
          )}

          {/* Lazy-Loaded Study Library (Bookmarks, Notes, Vocabulary, Plans & Backup) */}
          {libraryMounted && (
            <Suspense fallback={null}>
              <StudyLibraryDialog
                open={libraryOpen}
                onClose={() => setLibraryOpen(false)}
                triggerRef={libraryTriggerRef}
                currentBook={book}
                currentChapter={chapterNumber}
                linkEdition={linkEdition}
                bookmarks={bookmarks}
                savedWords={savedWords}
                notes={notes}
                highlights={highlights}
                completedChapters={completedChapters}
                activePlanId={activePlanId}
                onRemoveBookmark={removeBookmark}
                onRemoveWord={removeSavedWord}
                onReviewWord={reviewSavedWord}
                onDeleteNote={deleteNote}
                onRemoveHighlight={(b, c, v) =>
                  setHighlight({ book: b, chapter: c, verse: v, color: null })
                }
                onToggleChapterComplete={toggleChapterComplete}
                onSelectPlan={setActivePlan}
                onExportBackup={exportBackupJson}
                onImportBackup={importBackupJson}
                onSelectVerse={handleSelectVerse}
              />
            </Suspense>
          )}

          {/* Lazy-Loaded Keyboard Shortcuts Reference */}
          {shortcutsMounted && (
            <Suspense fallback={null}>
              <ShortcutsDialog
                open={shortcutsOpen}
                onClose={() => setShortcutsOpen(false)}
                hasFurigana={hasFurigana}
                hasEditions={hasEditions}
              />
            </Suspense>
          )}

          {/* Lazy-Loaded Mobile Reader Menu Drawer */}
          {mobileMenuMounted && (
            <Suspense fallback={null}>
              <MobileMenuDrawer
                open={mobileMenuOpen}
                onClose={() => setMobileMenuOpen(false)}
                triggerRef={mobileMenuTriggerRef}
                studyCount={studyCount}
                showEnglish={showEnglish}
                parallelLabel={parallelLabel}
                onToggleEnglish={toggleEnglish}
                onOpenLibrary={() => {
                  setLibraryMounted(true);
                  setLibraryOpen(true);
                }}
                hasStudyAids={hasStudyAids}
                hasFurigana={hasFurigana}
                step={fontStep}
                onStep={changeFontStep}
                face={fontFace}
                onFace={changeFontFace}
                showFurigana={showFurigana}
                unknownOnly={unknownOnly}
                onUnknownOnly={() => {
                  snapshotVerse();
                  toggleUnknownOnly();
                }}
                onToggleFurigana={toggleFurigana}
                showGlossHints={showGlossHints}
                onToggleGlossHints={toggleGlossHints}
                verticalMode={verticalMode}
                onToggleVerticalMode={toggleBook}
              />
            </Suspense>
          )}

          {copyToast && (
            <div
              role="status"
              aria-live="polite"
              className="print-hidden fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2 rounded-full border border-border bg-popover px-3.5 py-1.5 text-xs font-medium text-popover-foreground shadow-lg"
            >
              {copyToast}
            </div>
          )}

          <ReaderFooter
            hasEditions={hasMeijiAlternative}
            translation={translation}
          />
        </main>
      </div>
    </div>
  );
}

function ChapterPicker({
  book,
  chapter,
  count,
  linkEdition,
  compact = false,
}: {
  book: ChapterPageData["book"];
  chapter: number;
  count: number;
  linkEdition?: Edition["id"];
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        data-popup-open={open ? "" : undefined}
        aria-label={`Choose chapter, currently chapter ${chapter} of ${count}`}
        className="chapter-picker-trigger flex h-11 items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium shadow-xs transition-colors hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring data-popup-open:border-primary"
        onPointerEnter={() => setMounted(true)}
        onFocus={() => setMounted(true)}
        onClick={() => {
          setMounted(true);
          setOpen((prev) => !prev);
        }}
      >
        {compact ? (
          <>
            <span className="max-[639px]:hidden">
              Chapter {chapter} of {count}
            </span>
            <span className="tabular-nums sm:hidden">
              {chapter}/{count}
            </span>
          </>
        ) : (
          <span>
            Chapter {chapter} of {count}
          </span>
        )}
        <CaretDown
          aria-hidden
          className={cn(
            "size-4 text-primary transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {mounted && (
        <Suspense fallback={null}>
          <ChapterPickerPanel
            open={open}
            onOpenChange={setOpen}
            anchorRef={triggerRef}
            book={book}
            chapter={chapter}
            count={count}
            linkEdition={linkEdition}
          />
        </Suspense>
      )}
    </>
  );
}

function ChapterArrow({
  direction,
  target,
  linkEdition,
}: {
  direction: "previous" | "next";
  target?: ChapterTarget;
  linkEdition?: Edition["id"];
}) {
  const Icon = direction === "previous" ? CaretLeft : CaretRight;
  const label = target
    ? `${direction === "previous" ? "Previous" : "Next"} chapter (${target.book} ${target.chapter})`
    : `No ${direction} chapter`;

  if (!target) {
    return (
      <Button
        variant="ghost"
        size="icon"
        className="size-11 shrink-0 rounded-full border bg-card/50"
        disabled
        aria-label={label}
      >
        <Icon aria-hidden />
      </Button>
    );
  }

  return (
    <Link
      href={chapterHref(target.book, target.chapter, linkEdition)}
      aria-label={label}
      title={`${target.book} ${target.chapter} (${direction === "previous" ? "[" : "]"})`}
      className={cn(
        buttonVariants({ variant: "outline", size: "icon" }),
        "size-11 shrink-0 rounded-full bg-card text-primary hover:border-primary/60 hover:bg-primary hover:text-primary-foreground",
      )}
    >
      <Icon aria-hidden />
    </Link>
  );
}

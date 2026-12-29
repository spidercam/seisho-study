"use client";

import { CaretLeft, CaretRight, Check } from "@phosphor-icons/react/ssr";
import Link from "next/link";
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
import { ChapterArrow, ChapterPicker } from "@/components/chapter-navigation";
import type { ActiveGloss } from "@/components/gloss-popover";
import { PassageTools } from "@/components/passage-tools";
import {
  ReaderControlsBar,
  TranslationSelector,
  TranslationStatus,
} from "@/components/reader-controls-bar";
import { ReaderFooter } from "@/components/reader-footer";
import { ReaderHeader } from "@/components/reader-header";
import { buttonVariants } from "@/components/ui/button";
import { BookLabel } from "@/components/verse-navigator";
import { VerseRow } from "@/components/verse-row";
import {
  alignBookSheet,
  nearestVerse,
  restoreVerseInstant,
  useActiveVerse,
} from "@/hooks/use-active-verse";
import { useChapterAssets } from "@/hooks/use-chapter-assets";
import { usePassageSelection } from "@/hooks/use-passage-selection";
import { useReaderShortcuts } from "@/hooks/use-reader-shortcuts";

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
  const { resolvedTheme, setTheme } = useTheme();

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

  const {
    setRange,
    startRange,
    clearRange,
    selectedRange,
    setRangeEnd,
    closeRange,
  } = usePassageSelection(edition);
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
    setRange,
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

  const openSearch = useCallback(() => {
    setSearchMounted(true);
    setSearchOpen(true);
  }, []);

  const openLibrary = useCallback(() => {
    setLibraryMounted(true);
    setLibraryOpen(true);
  }, []);

  const openShortcuts = useCallback(() => {
    setShortcutsMounted(true);
    setShortcutsOpen(true);
  }, []);

  useReaderShortcuts({
    activeVerseRef,
    verseRanges,
    previous,
    next,
    linkEdition,
    navTriggerRef,
    resolvedTheme,
    setTheme,
    hasFurigana,
    hasEditions,
    editionId,
    editionIds,
    jumpToVerse,
    copyActiveVerse,
    toggleEnglish,
    toggleFurigana,
    chooseEdition,
    onClearGloss: clearGloss,
    onOpenSearch: openSearch,
    onOpenLibrary: openLibrary,
    onOpenShortcuts: openShortcuts,
  });

  const handleSelectVerse = useCallback(
    (v: number) => {
      clearRange();
      jumpToVerse(v, true);
    },
    [clearRange, jumpToVerse],
  );

  const parallelLabel = translations[translation];

  const translationSelector = (
    <TranslationSelector
      translation={translation}
      showEnglish={showEnglish}
      verticalMode={verticalMode}
      onPrefetchBsb={ensureBsb}
      onSelectTranslation={handleSelectTranslation}
    />
  );
  const translationStatus = (
    <TranslationStatus
      showEnglish={showEnglish}
      translation={translation}
      bsbError={bsbError}
      bsbLoading={bsbLoading}
      hasBsbChapter={Boolean(bsbChapter)}
      verticalMode={verticalMode}
      onRetryBsb={ensureBsb}
    />
  );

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

      <ReaderHeader
        book={book}
        chapterNumber={chapterNumber}
        chapterCount={chapterCount}
        linkEdition={linkEdition}
        activeVerseStore={activeVerseStore}
        onSelectVerse={handleSelectVerse}
        navTriggerRef={navTriggerRef}
        searchTriggerRef={searchTriggerRef}
        libraryTriggerRef={libraryTriggerRef}
        mobileMenuTriggerRef={mobileMenuTriggerRef}
        progressBarRef={progressBarRef}
        studyCount={studyCount}
        showEnglish={showEnglish}
        parallelLabel={parallelLabel}
        mobileMenuOpen={mobileMenuOpen}
        verticalMode={verticalMode}
        onPrefetchSearch={() => setSearchMounted(true)}
        onOpenSearch={openSearch}
        onPrefetchLibrary={() => setLibraryMounted(true)}
        onOpenLibrary={openLibrary}
        onToggleEnglish={toggleEnglish}
        onPrefetchMobileMenu={() => setMobileMenuMounted(true)}
        onOpenMobileMenu={() => {
          setMobileMenuMounted(true);
          setMobileMenuOpen(true);
        }}
        fontSettings={{
          hasStudyAids,
          hasFurigana,
          hasEditions,
          step: fontStep,
          onStep: changeFontStep,
          face: fontFace,
          onFace: changeFontFace,
          showFurigana,
          unknownOnly,
          onUnknownOnly: () => {
            snapshotVerse();
            toggleUnknownOnly();
          },
          onToggleFurigana: toggleFurigana,
          showGlossHints,
          onToggleGlossHints: toggleGlossHints,
          verticalMode,
          onToggleVerticalMode: toggleBook,
        }}
      />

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
            <ReaderControlsBar
              hasEditions={hasEditions}
              hasMeijiAlternative={hasMeijiAlternative}
              editionIds={editionIds}
              editionId={editionId}
              defaultEditionId={data.edition.id}
              defaultEditionYear={data.edition.year}
              edition={edition}
              linkEdition={linkEdition}
              editionLoading={editionLoading}
              editionError={editionError}
              verticalMode={verticalMode}
              onPrefetchMeiji={ensureMeiji}
              onChooseEdition={chooseEdition}
              onToggleVerticalMode={toggleBook}
              chapterPickerNav={chapterPickerNav}
              translationSelector={translationSelector}
              translationStatus={translationStatus}
            />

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
                        ? (() => {
                            let offset = 0;
                            return preview.headingTokens.map((token) => {
                              const pos = offset;
                              if (typeof token === "string") {
                                offset += token.length;
                                return token;
                              }
                              const [surface, key, reading] = token;
                              offset += surface.length;
                              return reading &&
                                !(unknownOnly && known.has(key)) ? (
                                <ruby key={`${key}-${pos}`}>
                                  {surface}
                                  <rt>{reading}</rt>
                                </ruby>
                              ) : (
                                surface
                              );
                            });
                          })()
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
                onEnd={setRangeEnd}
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
                onClose={closeRange}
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
                          key={`${edition.id}-p-${paragraph[0]?.n ?? "empty"}`}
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

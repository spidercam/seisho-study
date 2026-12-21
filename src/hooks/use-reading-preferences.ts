"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_SCRIPTURE_STEP,
  SCRIPTURE_SIZES,
  type ScriptureFace,
} from "@/components/font-size";
import type { Translation } from "@/lib/chapter";

const FONT_STEP_KEY = "seisho-study-font-step-v2";
const FONT_FACE_KEY = "seisho-study-font-face";
const TRANSLATION_KEY = "seisho-study-translation";
const SHOW_ENGLISH_KEY = "seisho-study-show-english";
const SHOW_FURIGANA_KEY = "seisho-study-show-furigana";
const SHOW_GLOSS_HINTS_KEY = "seisho-study-show-gloss-hints";
const VERTICAL_JA_KEY = "seisho-study-vertical-ja";

function setRootDataset(key: string, value: string) {
  document.documentElement.dataset[key] = value;
}

function saveStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage unavailable
  }
}

export function useReadingPreferences({
  onBeforeLayoutChange,
  onClearGloss,
}: {
  onBeforeLayoutChange: () => void;
  onClearGloss: () => void;
}) {
  const [fontStep, setFontStep] = useState(DEFAULT_SCRIPTURE_STEP);
  const [fontFace, setFontFace] = useState<ScriptureFace>("serif");
  const [translation, setTranslation] = useState<Translation>("KJV");
  const [showEnglish, setShowEnglish] = useState(true);
  const [animationsReady, setAnimationsReady] = useState(false);
  const [furiganaEnabled, setShowFurigana] = useState(true);
  const [showGlossHints, setShowGlossHints] = useState(true);
  const [verticalMode, setVerticalMode] = useState(false);

  // Sync React controls with preferences already applied pre-paint on <html>
  useEffect(() => {
    const ds = document.documentElement.dataset;
    if (ds.fontStep !== undefined) {
      const parsed = Number(ds.fontStep);
      if (
        Number.isInteger(parsed) &&
        parsed >= 0 &&
        parsed < SCRIPTURE_SIZES.length
      ) {
        setFontStep(parsed);
      }
    }
    if (ds.fontFace === "sans" || ds.fontFace === "serif") {
      setFontFace(ds.fontFace);
    }
    if (ds.english === "false") setShowEnglish(false);
    if (ds.furigana === "false") setShowFurigana(false);
    if (ds.glossHints === "false") setShowGlossHints(false);
    if (ds.vertical === "true") setVerticalMode(true);

    try {
      if (localStorage.getItem(TRANSLATION_KEY) === "BSB") {
        setTranslation("BSB");
      }
    } catch {
      // Storage unavailable
    }

    let innerRaf = 0;
    const outerRaf = requestAnimationFrame(() => {
      innerRaf = requestAnimationFrame(() => setAnimationsReady(true));
    });
    return () => {
      cancelAnimationFrame(outerRaf);
      if (innerRaf) cancelAnimationFrame(innerRaf);
    };
  }, []);

  // Lazy-load the Sans @font-face declarations only when Sans is selected,
  // keeping render-blocking CSS focused on the default Serif typeface.
  useEffect(() => {
    if (fontFace === "sans") {
      void import("@/fonts/fonts-sans.css");
    }
  }, [fontFace]);

  const changeFontStep = useCallback(
    (nextStep: number) => {
      if (
        nextStep === fontStep ||
        nextStep < 0 ||
        nextStep >= SCRIPTURE_SIZES.length
      ) {
        return;
      }
      onBeforeLayoutChange();
      onClearGloss();
      setFontStep(nextStep);
      setRootDataset("fontStep", String(nextStep));
      saveStorage(FONT_STEP_KEY, String(nextStep));
    },
    [fontStep, onBeforeLayoutChange, onClearGloss],
  );

  const changeFontFace = useCallback(
    (nextFace: ScriptureFace) => {
      if (nextFace === fontFace) return;
      onBeforeLayoutChange();
      onClearGloss();
      setFontFace(nextFace);
      setRootDataset("fontFace", nextFace);
      saveStorage(FONT_FACE_KEY, nextFace);
    },
    [fontFace, onBeforeLayoutChange, onClearGloss],
  );

  const toggleEnglish = useCallback(() => {
    onClearGloss();
    setAnimationsReady(true);
    setShowEnglish((prev) => {
      const nextVal = !prev;
      setRootDataset("english", String(nextVal));
      saveStorage(SHOW_ENGLISH_KEY, String(nextVal));
      if (nextVal) {
        setVerticalMode(false);
        setRootDataset("vertical", "false");
        saveStorage(VERTICAL_JA_KEY, "false");
      }
      return nextVal;
    });
  }, [onClearGloss]);

  const setEnglishVisible = useCallback(
    (visible: boolean) => {
      if (visible) {
        setVerticalMode(false);
        setRootDataset("vertical", "false");
        saveStorage(VERTICAL_JA_KEY, "false");
      }
      setShowEnglish((prev) => {
        if (prev === visible) return prev;
        onClearGloss();
        setAnimationsReady(true);
        setRootDataset("english", String(visible));
        saveStorage(SHOW_ENGLISH_KEY, String(visible));
        return visible;
      });
    },
    [onClearGloss],
  );

  const chooseTranslation = useCallback(
    (nextTr: Translation, onSelectBsb?: () => void) => {
      if (nextTr === "BSB") onSelectBsb?.();
      if (nextTr !== translation) {
        setTranslation(nextTr);
        saveStorage(TRANSLATION_KEY, nextTr);
      }
      setEnglishVisible(true);
    },
    [setEnglishVisible, translation],
  );

  const toggleFurigana = useCallback(() => {
    onBeforeLayoutChange();
    setShowFurigana((prev) => {
      const nextVal = !prev;
      setRootDataset("furigana", String(nextVal));
      saveStorage(SHOW_FURIGANA_KEY, String(nextVal));
      return nextVal;
    });
  }, [onBeforeLayoutChange]);

  const toggleGlossHints = useCallback(() => {
    setShowGlossHints((prev) => {
      const nextVal = !prev;
      setRootDataset("glossHints", String(nextVal));
      saveStorage(SHOW_GLOSS_HINTS_KEY, String(nextVal));
      return nextVal;
    });
  }, []);

  const toggleVerticalMode = useCallback(() => {
    onBeforeLayoutChange();
    onClearGloss();
    setVerticalMode((prev) => {
      const nextVal = !prev;
      setRootDataset("vertical", String(nextVal));
      saveStorage(VERTICAL_JA_KEY, String(nextVal));
      if (nextVal) {
        setShowEnglish(false);
        setRootDataset("english", "false");
        saveStorage(SHOW_ENGLISH_KEY, "false");
      }
      return nextVal;
    });
  }, [onBeforeLayoutChange, onClearGloss]);

  return {
    fontStep,
    fontFace,
    translation,
    showEnglish,
    animationsReady,
    furiganaEnabled,
    showGlossHints,
    verticalMode,
    changeFontStep,
    changeFontFace,
    toggleEnglish,
    setEnglishVisible,
    chooseTranslation,
    toggleFurigana,
    toggleGlossHints,
    toggleVerticalMode,
  };
}

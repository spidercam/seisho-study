import { expect, test } from "@playwright/test";

test.describe("Seisho Study homepage E2E", () => {
  test("opens the passage selection menu from the centered link and navigates to book, chapter, and verse", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Seisho Study",
    );

    const trigger = page.getByRole("button", {
      name: "Select by book, chapter, or verse",
    });
    await expect(trigger).toBeVisible();
    await trigger.click();

    const popup = page.getByLabel("Choose a passage");
    await expect(popup).toBeVisible();

    // Switch to New Testament, select Romans -> Chapter 8 -> Verse 28
    await popup
      .getByRole("group", { name: "Testament" })
      .getByRole("button", { name: /New Testament/ })
      .click();
    await popup.getByRole("button", { name: "Romans", exact: true }).click();
    await popup.getByRole("button", { name: "Chapter 8", exact: true }).click();
    await popup.getByRole("link", { name: "Verse 28", exact: true }).click();

    await expect(page).toHaveURL(/\/romans\/8\/#v28$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Epistle to the Romans",
    );
    expect(errors).toEqual([]);
  });

  test("inline search bar supports verse reference jump and full-text Japanese/English search", async ({
    page,
  }) => {
    await page.goto("/");

    const searchInput = page.getByRole("searchbox", {
      name: "Search Japanese or English scripture",
    });
    await expect(searchInput).toBeVisible();

    // Katakana query highlights hiragana reading match
    await searchInput.fill("ハジメ");
    await expect(page.locator("#home-search-hit-0 mark").first()).toBeVisible();

    // Direct verse reference jump with Enter
    await searchInput.fill("John 3:16");
    await expect(page.locator("#home-search-hit-ref a")).toContainText(
      "John 3:16",
    );
    await searchInput.press("Enter");
    await expect(page).toHaveURL(/\/3\/#v16$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Gospel of John",
    );
  });

  test("renders homepage and selection popup on mobile without horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await expect(
      page.getByRole("searchbox", {
        name: "Search Japanese or English scripture",
      }),
    ).toBeVisible();

    const trigger = page.getByRole("button", {
      name: "Select by book, chapter, or verse",
    });
    await expect(trigger).toBeVisible();
    await trigger.click();

    const popup = page.getByLabel("Choose a passage");
    await expect(popup).toBeVisible();
    await popup.getByRole("button", { name: "Psalms", exact: true }).click();
    await popup
      .getByRole("button", { name: "Chapter 23", exact: true })
      .click();
    await expect(
      popup.getByRole("link", { name: "Read chapter" }),
    ).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
  });
});

test.describe("Seisho Study reader E2E", () => {
  test("renders John 1 without console/page errors and opens a gloss popover with save", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/1/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Gospel of John",
    );

    // Tap the first glossable kanji token and verify popover + save word
    const firstToken = page.locator(".gloss-token[data-g]").first();
    await firstToken.click();
    const saveButton = page.getByRole("button", {
      name: /Save .* to vocabulary/i,
    });
    await expect(saveButton).toBeVisible();
    await saveButton.click();
    await expect(
      page.getByRole("button", { name: /Remove .* from saved vocabulary/i }),
    ).toBeVisible();

    // Close popover with Escape and open Study Library (v) to verify saved word
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: /Remove .* from saved vocabulary/i }),
    ).toBeHidden();
    await page.keyboard.press("v");
    const library = page.getByRole("dialog", { name: "Study library" });
    await expect(library).toBeVisible();
    await library.getByRole("tab", { name: /Vocabulary \(1\)/ }).click();
    await expect(
      library.getByRole("button", { name: "Anki TSV" }),
    ).toBeVisible();

    await library.getByRole("searchbox").fill("John 1:1");
    await expect(library.getByRole("listitem")).toHaveCount(1);

    expect(errors).toEqual([]);
  });

  test("switches editions (Taishō ↔ Meiji) and English translation (KJV ↔ BSB)", async ({
    page,
  }) => {
    await page.goto("/1/");

    // Right parallel column only offers English translations (KJV / BSB)
    const englishGroup = page.getByRole("group", {
      name: "English translation",
    });
    await expect(englishGroup.getByRole("button")).toHaveText(["KJV", "BSB"]);

    // Switch to Meiji edition
    const meijiBtn = page
      .getByRole("group", { name: "Japanese Bible edition" })
      .getByRole("button", { name: /Meiji Translation/ });
    await meijiBtn.click();
    await expect(meijiBtn).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/\?ed=meiji/);

    // Switch parallel column to BSB
    const bsbBtn = englishGroup.getByRole("button", { name: "BSB" });
    await bsbBtn.click();
    await expect(bsbBtn).toHaveAttribute("aria-pressed", "true");

    // Toggle parallel column off and back on with keyboard shortcut 'p'
    await page.keyboard.press("p");
    await expect(page.locator("html")).toHaveAttribute("data-english", "false");
    await page.keyboard.press("p");
    await expect(page.locator("html")).toHaveAttribute("data-english", "true");
  });

  test("search supports verse reference jump, multi-word search, and katakana reading highlight", async ({
    page,
  }) => {
    await page.goto("/1/");

    // Open search with '/'
    await page.keyboard.press("/");
    const searchInput = page.getByRole("searchbox", {
      name: "Search Japanese or English scripture",
    });
    await expect(searchInput).toBeVisible();

    // Direct verse reference jump
    await searchInput.fill("Rom 8:28");
    const jumpLink = page.locator("#search-hit-ref a");
    await expect(jumpLink).toContainText("Romans 8:28");

    // Katakana query highlights hiragana furigana reading
    await searchInput.fill("ハジメ");
    await expect(page.locator("#search-hit-0 mark").first()).toBeVisible();

    // Jump to Romans 8:28 via reference
    await searchInput.fill("Rom 8:28");
    await searchInput.press("Enter");
    await expect(page).toHaveURL(/\/romans\/8\/#v28$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Epistle to the Romans",
    );
  });

  test("bookmarks a verse, opens shortcuts dialog (?), and toggles vertical Japanese mode", async ({
    page,
  }) => {
    await page.goto("/1/");

    // Bookmark verse 1
    const actions = page.getByRole("button", {
      name: /^Verse actions for John 1:1(,|$)/,
    });
    await actions.click();
    await page.getByRole("menuitem", { name: "Bookmark" }).click();
    await expect(actions).toHaveAccessibleName(
      "Verse actions for John 1:1, bookmarked",
    );
    await actions.press("Enter");
    await expect(
      page.getByRole("menuitem", { name: "Remove bookmark" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(actions).toBeFocused();

    // Open keyboard shortcuts dialog with '?'
    await page.keyboard.press("?");
    await expect(
      page.getByRole("dialog", { name: "Keyboard shortcuts" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");

    // Open typography settings and enable vertical Japanese mode
    await page
      .getByRole("button", { name: "Reading and typography settings" })
      .click();
    await page.getByRole("switch", { name: /Vertical Japanese/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");
    await expect(page.locator("#v1 .scripture")).toHaveCSS(
      "writing-mode",
      "vertical-rl",
    );
    await expect(page.locator(".book-details .scripture-en")).toBeVisible();
    await expect(page.locator(".book-details .scripture-en")).toHaveCSS(
      "writing-mode",
      "horizontal-tb",
    );
  });

  test("remembers vertical Japanese independently of parallel reading", async ({
    page,
  }) => {
    await page.goto("/1/");
    const toggle = page.getByRole("button", { name: /Vertical Japanese/ });
    const english = page.locator(".book-details .scripture-en");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#v1 .gloss-token").first()).toHaveCSS(
      "writing-mode",
      "vertical-rl",
    );
    await expect(english).toContainText("In the beginning");
    await page.reload();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: /Hide .* parallel/ }).click();
    await expect(page.locator(".scripture-article")).toHaveCSS(
      "writing-mode",
      "vertical-rl",
    );
    await page.getByRole("button", { name: "BSB", exact: true }).click();
    await expect(english).toBeVisible();
    await expect(page.locator("#v1 .scripture")).toHaveCSS(
      "writing-mode",
      "vertical-rl",
    );
    await page.getByRole("button", { name: /Horizontal Japanese/ }).click();
    await expect(page.locator("#v1 .scripture")).toHaveCSS(
      "writing-mode",
      "horizontal-tb",
    );
  });

  test("Book theme and continuous vertical columns", async ({ page }) => {
    await page.goto("/1/");
    const vertical = page.getByRole("button", { name: /Vertical Japanese/ });
    await vertical.click();
    await page
      .getByRole("button", { name: "Reading and typography settings" })
      .click();
    await page.getByRole("button", { name: "Book", exact: true }).click();
    await expect(page.locator("html")).toHaveClass(/bunko/);
    await page.keyboard.press("Escape");
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/bunko/);
    await expect(vertical).toHaveAttribute("aria-pressed", "true");

    const marks = await page.evaluate(async () => {
      await document.fonts.ready;
      return ["#v1", "#v2"].map((id) => {
        const mark = document.querySelector(`${id} .verse-mark`);
        if (!mark) throw new Error(`Missing verse mark for ${id}`);
        const r = mark.getBoundingClientRect();
        return [r.x, r.y];
      });
    });
    expect(marks[1][0]).toBeLessThan(marks[0][0]);
    expect(marks[1][1]).toBeGreaterThan(marks[0][1]);
    await page.setViewportSize({ width: 320, height: 740 });
    const ja = await page
      .getByRole("group", { name: "Japanese Bible edition" })
      .boundingBox();
    const en = await page
      .getByRole("group", { name: "English translation" })
      .boundingBox();
    const direction = await page
      .getByRole("group", { name: "Japanese writing direction" })
      .boundingBox();
    expect(direction?.y).toEqual(ja?.y);
    expect(en?.y).toBeGreaterThan(ja?.y ?? 0);
    // Vertical columns can take several frames to reflow after resizing.
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(320);
    await page.getByRole("button", { name: "Open reader menu" }).click();
    await page.getByRole("button", { name: "Dark", exact: true }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
  });

  test("keeps vertical Japanese and horizontal English within a phone screen", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/1/");
    await page.getByRole("button", { name: /Vertical Japanese/ }).click();
    const verse = page.locator("#v1");
    await expect(verse.locator("rt").first()).toBeVisible();
    await expect(verse.locator(".scripture")).toHaveCSS(
      "writing-mode",
      "vertical-rl",
    );
    await expect(page.locator(".book-details .scripture-en")).toHaveCSS(
      "writing-mode",
      "horizontal-tb",
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
  });

  test("highlights corresponding words bidirectionally on hover across Taishō/Meiji and KJV/BSB", async ({
    page,
  }) => {
    await page.goto("/1/");

    const verse1 = page.locator("#v1");
    // Wait for glosses to load so aligned English words render
    const firstWordEn = verse1
      .locator(".en-word", { hasText: /^Word$/ })
      .first();
    await expect(firstWordEn).toBeVisible();

    // Hover Japanese "神" in Taishō -> highlights both "God" occurrences in KJV
    await verse1.locator('.gloss-token[data-g="神|かみ"]').first().hover();
    await expect(
      verse1.locator('.en-word[data-aligned="true"]', { hasText: /^God$/ }),
    ).toHaveCount(2);

    // Hover English "Word" in KJV -> highlights all 3 "言" occurrences in Taishō
    await firstWordEn.hover();
    await expect(
      verse1.locator('.gloss-token[data-g="言|ことば"][data-aligned="true"]'),
    ).toHaveCount(3);

    // Switch to Meiji + BSB and verify bidirectional hover highlighting still works
    await page
      .getByRole("group", { name: "Japanese Bible edition" })
      .getByRole("button", { name: /Meiji Translation/ })
      .click();
    await page
      .getByRole("group", { name: "English translation" })
      .getByRole("button", { name: "BSB" })
      .click();

    await verse1.locator('.gloss-token[data-g="道|ことば"]').first().hover();
    await expect(
      verse1.locator('.en-word[data-aligned="true"]', { hasText: /^Word$/ }),
    ).toHaveCount(3);

    await verse1
      .locator(".en-word", { hasText: /^beginning$/ })
      .first()
      .hover();
    await expect(
      verse1.locator('.gloss-token[data-g="太初|はじめ"][data-aligned="true"]'),
    ).toHaveCount(1);
  });

  test("collapses top menu into a mobile hamburger drawer without horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/1/");

    // Desktop-only buttons are hidden; hamburger menu button is visible
    const menuBtn = page.getByRole("button", { name: "Open reader menu" });
    await expect(menuBtn).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Reading and typography settings" }),
    ).toBeHidden();

    // No horizontal overflow on mobile viewport
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);

    // Open mobile drawer and toggle Parallel English + open Study Library
    await menuBtn.click();
    const drawer = page.getByRole("dialog", { name: "Reader menu" });
    await expect(drawer).toBeVisible();

    const parallelSwitch = drawer.getByRole("switch", {
      name: /Parallel English/,
    });
    await parallelSwitch.click();
    await expect(page.locator("html")).toHaveAttribute("data-english", "false");
    await parallelSwitch.click();
    await expect(page.locator("html")).toHaveAttribute("data-english", "true");

    await drawer.getByRole("button", { name: "Study Library" }).click();
    await expect(
      page.getByRole("dialog", { name: "Study library" }),
    ).toBeVisible();
  });
});

test("both footers link to support with a clear label", async ({ page }) => {
  for (const path of ["/", "/1/"]) {
    await page.goto(path);
    await expect(
      page
        .locator("footer")
        .getByRole("link", { name: "Support This Project", exact: true }),
    ).toHaveAttribute("href", "/support/");
  }
});

test("filters bookmarks by reference, Japanese title, and excerpt", async ({
  page,
}) => {
  await page.goto("/1/");
  for (const verse of [1, 10]) {
    await page
      .getByRole("button", {
        name: `Verse actions for John 1:${verse}`,
        exact: true,
      })
      .click();
    await page.getByRole("menuitem", { name: "Bookmark" }).click();
    await expect(page.getByRole("menu")).toBeHidden();
  }
  await page.keyboard.press("v");
  const library = page.getByRole("dialog", { name: "Study library" });
  const filter = library.getByRole("searchbox", { name: "Filter bookmarks" });
  const items = library.getByRole("listitem");
  await filter.fill("John 1:1");
  await expect(items).toHaveCount(1);
  await expect(items).toContainText("John 1:1");
  await filter.fill("よはね");
  await expect(items).toHaveCount(2);
  await filter.fill("太初");
  await expect(items).toHaveCount(1);
  await filter.fill("Romans");
  await expect(library.getByText("No matching bookmarks.")).toBeVisible();
  await filter.clear();
  await expect(items).toHaveCount(2);
});

test("Continue Reading appears on homepage after reading a chapter", async ({
  page,
}) => {
  await page.goto("/romans/8/#v28");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Epistle to the Romans",
  );
  await page.getByRole("button", { name: "Verse 28", exact: true }).click();
  // Navigate back to homepage via header link (triggers history save on unmount)
  await page.getByRole("link", { name: "Seisho Study" }).click();
  await expect(page).toHaveURL(/\/$/);
  const continueSection = page.getByRole("region", {
    name: "Continue reading",
  });
  await expect(continueSection).toBeVisible();
  await expect(continueSection).toContainText(/Romans 8:(27|28)/);
  await continueSection.getByRole("link", { name: /Romans 8:/ }).click();
  await expect(page).toHaveURL(/\/romans\/8\/#v(27|28)$/);
});

test("supports personal verse notes, highlights, and library Notes tab", async ({
  page,
}) => {
  await page.goto("/1/");
  await page
    .getByRole("button", { name: "Verse actions for John 1:1", exact: true })
    .click();
  await page
    .getByRole("menuitem", {
      name: "Add note or highlight",
      exact: true,
    })
    .click();

  await page
    .getByRole("button", { name: "Highlight John 1:1 Amber", exact: true })
    .click();
  await expect(page.locator("#v1")).toHaveAttribute("data-highlight", "yellow");

  const textarea = page.getByRole("textbox", {
    name: "Personal note for John 1:1",
  });
  await textarea.fill("Logos — echo of Genesis 1:1");
  await page.getByRole("button", { name: "Save note", exact: true }).click();

  await expect(page.locator("#v1")).toContainText(
    "Logos — echo of Genesis 1:1",
  );

  // Verify note & highlight appear in Study Library Notes tab
  await page.keyboard.press("v");
  const library = page.getByRole("dialog", { name: "Study library" });
  await library.getByRole("tab", { name: /Notes \(2\)/ }).click();
  await expect(library).toContainText("Logos — echo of Genesis 1:1");
  await expect(library).toContainText("Highlights (1)");
});

test("reviews saved vocabulary with spaced-repetition flashcards", async ({
  page,
}) => {
  await page.goto("/1/");
  await page.locator(".gloss-token[data-g]").first().click();
  await page.getByRole("button", { name: /Save .* to vocabulary/i }).click();
  await page.keyboard.press("Escape");

  await page.keyboard.press("v");
  const library = page.getByRole("dialog", { name: "Study library" });
  await library.getByRole("tab", { name: /Vocabulary \(1\)/ }).click();
  await library.getByRole("button", { name: /Flashcards \(1 due\)/ }).click();

  await library.getByRole("button", { name: "Show Answer" }).click();
  await library.getByRole("button", { name: /^Good/ }).click();
  await expect(library).toContainText("Review session complete!");
});

test("opens Japanese concordance from a gloss popover with book breakdown", async ({
  page,
}) => {
  await page.goto("/1/");
  await page.locator(".gloss-token[data-g]").first().click();
  await page.getByRole("button", { name: /Find all occurrences of/ }).click();

  const searchDialog = page.getByRole("dialog", { name: "Search scripture" });
  await expect(searchDialog).toBeVisible();
  const breakdown = searchDialog.getByRole("group", {
    name: "Concordance breakdown by book",
  });
  await expect(breakdown).toBeVisible();
  await expect(
    breakdown.getByRole("button", { name: /^All \(/ }),
  ).toBeVisible();
});

test("tracks chapter completion in reading plans and restores backup JSON", async ({
  page,
}) => {
  await page.goto("/1/");
  const markBtn = page.getByRole("button", { name: "Mark chapter read" });
  await markBtn.click();
  await expect(
    page.getByRole("button", { name: "Chapter read" }),
  ).toBeVisible();

  await page.keyboard.press("v");
  const library = page.getByRole("dialog", { name: "Study library" });
  await library.getByRole("tab", { name: /Plans \(1\)/ }).click();
  await expect(library).toContainText("1 of 21 chapters completed");
  await expect(
    library.getByRole("link", { name: /Next: John 2/ }),
  ).toBeVisible();

  // Restore a JSON backup into Offline & Backup tab
  await library.getByRole("tab", { name: "Offline & Backup" }).click();
  const backupPayload = JSON.stringify({
    version: 1,
    exportedAt: "2026-12-20T00:00:00.000Z",
    bookmarks: [
      {
        book: "Psalms",
        chapter: 23,
        verse: 1,
        snippet: "ヱホバはわが牧者なり",
        savedAt: 1700000000000,
      },
    ],
    savedWords: [],
    notes: [
      {
        book: "Psalms",
        chapter: 23,
        verse: 1,
        text: "Restored study note",
        updatedAt: 1700000000000,
      },
    ],
    highlights: [],
    completedChapters: ["Psalms:23"],
    activePlanId: "john",
  });

  await library
    .locator('input[type="file"][aria-label="Import study backup JSON"]')
    .setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(backupPayload, "utf8"),
    });

  await expect(library).toContainText("Restored (merge):");
  await library.getByRole("tab", { name: /Bookmarks \(1\)/ }).click();
  await expect(library).toContainText("Psalms 23:1");
});

test("verse shortcuts move focus and the current verse together", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/1/");
  const current = page.locator('.verse-mark[aria-current="location"]');
  await expect(current).toHaveText("1");
  for (const [key, verse] of [
    ["j", "2"],
    ["k", "1"],
  ]) {
    await page.keyboard.press(key);
    await expect(current).toHaveText(verse);
    await expect(current).toBeFocused();
    await expect(current).toBeInViewport();
  }
});

test("verse menu copies the chosen passage on a narrow screen", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 360, height: 720 });
  await page.goto("/1/");
  const trigger = page.getByRole("button", {
    name: "Verse actions for John 1:2",
    exact: true,
  });
  await trigger.click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("j");
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: "Copy verse and link" }).click();
  await expect(menu).toBeHidden();
  await expect(page.locator("#v2 [role=status]")).toHaveText("Copied John 1:2");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /^John 1:2\n[\s\S]+#v2$/,
  );
});

test.describe("Short touch screens", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 568 } });

  test("clears search and exposes multiple chapter rows without scrolling", async ({
    page,
  }) => {
    await page.goto("/");
    const input = page.getByRole("searchbox");
    await input.tap();
    await input.fill("John 3:16");
    await page.getByRole("button", { name: "Clear search" }).tap();
    await expect(input).toHaveValue("");
    await page.getByRole("button", { name: /Select by book/ }).tap();
    const chapter = page.getByRole("button", {
      name: "Chapter 9",
      exact: true,
    });
    await expect(chapter).toBeInViewport({ ratio: 1 });
    await chapter.tap();
    await expect(
      page.getByRole("link", { name: "Read chapter" }),
    ).toBeVisible();
  });

  test("chapter links have room for a fingertip", async ({ page }) => {
    await page.goto("/books/");
    const chapter = page
      .getByRole("navigation", { name: "Genesis chapters" })
      .getByRole("link")
      .first();
    const box = await chapter.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
    await chapter.tap();
    await expect(page).toHaveURL(/\/genesis\/1\/$/);
  });
});

test("homepage search closes when tabbing beyond the results", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("searchbox").fill("John 3:16");
  const result = page.locator("#home-search-hit-ref a");
  await result.focus();
  await expect(result).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Select by book, chapter, or verse" }),
  ).toBeFocused();
  await expect(result).toBeHidden();
});

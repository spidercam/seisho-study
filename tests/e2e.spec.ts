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
    const bookmarkBtn = page.getByRole("button", {
      name: "Bookmark John 1:1",
      exact: true,
    });
    await bookmarkBtn.click();
    await expect(
      page.getByRole("button", {
        name: "Remove bookmark for John 1:1",
        exact: true,
      }),
    ).toBeVisible();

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
    await expect(page.locator("html")).toHaveAttribute("data-english", "false");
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

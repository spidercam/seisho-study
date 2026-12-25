import { expect, test } from "@playwright/test";

test.use({
  reducedMotion: "reduce",
  serviceWorkers: "block",
  viewport: { width: 390, height: 844 },
});
test("turns pages right to left, follows the selected verse and keeps its tools", async ({
  page,
}) => {
  await page.goto("/1/");
  await page.getByRole("button", { name: /Vertical Japanese/ }).click();
  const article = page.locator(".scripture-article");
  const foot = page.locator(".book-foot");
  await expect(foot).toContainText("John 1:1");
  await expect(
    page.getByRole("button", { name: "Previous page", exact: true }),
  ).toBeDisabled();
  await page.locator("#v2 .verse-mark").click();
  await expect(foot).toContainText("John 1:2");
  await expect(foot).toContainText("The same was in the beginning");
  await foot
    .getByRole("button", { name: "Verse actions for John 1:2" })
    .click();
  await page.getByRole("menuitem", { name: "Bookmark" }).click();
  await expect(foot.getByRole("button", { name: /bookmarked/ })).toBeVisible();
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(page.locator(".book-running-head")).toContainText("Page 2 /");
  await expect
    .poll(() => article.evaluate((el) => el.scrollLeft + el.clientWidth))
    .toBeCloseTo(0);
  await expect(page.locator("#v2")).not.toBeInViewport();
  await expect(
    page.locator("[data-active=true][data-verse-anchor]"),
  ).toBeInViewport();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".book-running-head")).toContainText("Page 1 /");
  await page.locator('#v1 [data-g="言|ことば"]').first().click();
  await expect(page.locator("[data-slot=popover-content]")).toContainText(
    "word",
  );
  await expect(foot).toContainText("John 1:1");
});

test("verse links, resizing and switching translations preserve the selected passage", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("seisho-study-vertical-ja", "true"),
  );
  await page.goto("/1/#v45");
  const foot = page.locator(".book-foot");
  await expect(foot).toContainText("John 1:45");
  await expect(page.locator("#v45 .verse-mark")).toBeInViewport();
  await page.keyboard.press("j");
  await expect(foot).toContainText("John 1:46");
  await page.setViewportSize({ width: 1040, height: 720 });
  await expect(page.locator("#v46 .verse-mark")).toBeInViewport();
  await page.keyboard.press("p");
  await expect(foot.locator(".scripture-en")).toBeHidden();
  const bsb = foot.getByRole("button", { name: "BSB", exact: true });
  await expect(bsb).toHaveAttribute("aria-pressed", "false");
  await bsb.click();
  await expect(bsb).toHaveAttribute("aria-pressed", "true");
  await expect(foot.locator(".scripture-en")).toBeVisible();
  await expect(foot).toContainText("John 1:46");
  await expect(page.locator("#v46 .verse-mark")).toBeInViewport();
  await page.getByRole("button", { name: /Horizontal Japanese/ }).click();
  await expect(page.locator("#v46 .scripture-en")).toBeInViewport();
  await expect(
    page
      .locator(".reader-controls-bar")
      .getByRole("button", { name: "BSB", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("the footer can retry a missing translation without losing the verse", async ({
  page,
}) => {
  await page.route("**/data/b/john.json", (route) => route.abort());
  await page.goto("/1/");
  await page.getByRole("button", { name: /Vertical Japanese/ }).click();
  const foot = page.locator(".book-foot");
  await foot.getByRole("button", { name: "Next verse" }).click();
  await foot.getByRole("button", { name: "BSB", exact: true }).click();
  const retry = foot.getByRole("button", { name: /BSB unavailable/ });
  await expect(retry).toBeVisible();
  await expect(foot).toContainText("The same was in the beginning");
  await page.unroute("**/data/b/john.json");
  await retry.click();
  await expect(foot).toContainText("He was with God in the beginning.");
  await expect(foot).toContainText("John 1:2");
  await expect(retry).toBeHidden();
});

test("page picker tracks progress and the verse controls update a single translation", async ({
  page,
}) => {
  await page.goto("/1/");
  await page.getByRole("button", { name: /Vertical Japanese/ }).click();
  const sheet = page.locator(".book-sheet");
  const foot = sheet.locator(".book-foot");
  await expect(foot).toBeInViewport({ ratio: 1 });
  await expect(sheet.locator(".scripture-en")).toHaveCount(1);
  await expect(
    foot.getByRole("button", { name: "Previous verse" }),
  ).toBeDisabled();
  await foot.getByRole("button", { name: "Next verse" }).click();
  await expect(foot).toContainText("John 1:2");
  await expect(foot).toContainText("The same was in the beginning");
  await foot.getByRole("button", { name: "Previous verse" }).click();
  await expect(foot).toContainText("John 1:1");
  const picker = page.getByRole("combobox", { name: "Go to page" });
  const count = await picker.locator("option").count();
  expect(count).toBeGreaterThan(2);
  await expect(picker.locator("option").first()).toContainText(
    /Page 1 \(vv?\. 1/,
  );
  const progress = page.locator(".reader-progress");
  await picker.selectOption({ value: String(count - 1) });
  await expect(
    page.getByRole("button", { name: "Next page", exact: true }),
  ).toBeDisabled();
  await expect(progress).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
  await expect(page.locator("#v51 .scripture")).toBeInViewport();
  await expect(sheet.locator(".scripture-en")).toHaveCount(1);
  await picker.selectOption({ value: "0" });
  await expect(foot).toContainText("John 1:1");
  await expect(progress).not.toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
});

test("verse controls flank the translation and share a row above it on phones", async ({
  page,
}) => {
  await page.goto("/1/");
  await page.getByRole("button", { name: /Vertical Japanese/ }).click();
  const foot = page.locator(".book-foot");
  await expect(foot.locator(".scripture-en")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  await expect(
    page.getByRole("group", { name: "English translation" }),
  ).toHaveCount(1);
  await expect(
    foot
      .getByRole("group", { name: "English translation" })
      .getByRole("button"),
  ).toHaveText(["KJV", "BSB"]);
  for (const width of [390, 701, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    const [reference, version, scripture, actions] = await foot.evaluate((el) =>
      [
        ".book-reference > span",
        '.book-reference [role="group"]',
        ".scripture-en",
        ".book-verse-actions",
      ].map((selector) => {
        const element = el.querySelector(selector);
        if (!element) throw new Error(`Missing footer element ${selector}`);
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return { left, right, top, bottom, centerY: (top + bottom) / 2 };
      }),
    );
    expect(reference.right).toBeLessThan(version.left);
    expect(reference.centerY).toBeCloseTo(version.centerY, 0);
    expect(actions.centerY).toBeCloseTo(reference.centerY, 0);
    if (width === 390) {
      expect(version.right).toBeLessThan(actions.left);
      expect(actions.bottom).toBeLessThanOrEqual(scripture.top);
    } else {
      expect(version.right).toBeLessThan(scripture.left);
      expect(scripture.right).toBeLessThan(actions.left);
      expect(actions.centerY).toBeCloseTo(scripture.centerY, 0);
    }
  }
});

test("desktop book sheet fits on screen, keeps punctuation attached, switches translations in place, and marks study notes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() =>
    localStorage.setItem("seisho-study-vertical-ja", "true"),
  );
  await page.goto("/1/");
  const sheet = page.locator(".book-sheet");
  const foot = sheet.locator(".book-foot");
  await expect(foot.locator(".scripture-en")).toBeVisible();
  await expect(foot).toBeInViewport({ ratio: 0.95 });

  // Chapter title is centered and chapter picker sits between Japanese and direction toggles
  const headerLayout = await page.evaluate(() => {
    const rectOf = (selector: string) => {
      const el = document.querySelector(selector);
      if (!el) throw new Error(`Missing element ${selector}`);
      return el.getBoundingClientRect();
    };
    const header = rectOf(".reader-chapter-header");
    const titleSpans = [
      ...document.querySelectorAll(
        ".reader-chapter-title > span:not(.sr-only)",
      ),
    ].map((el) => el.getBoundingClientRect());
    const titleCenter =
      (Math.min(...titleSpans.map((r) => r.left)) +
        Math.max(...titleSpans.map((r) => r.right))) /
      2;
    const headerCenter = (header.left + header.right) / 2;
    const ja = rectOf('[aria-label="Japanese Bible edition"]');
    const chapter = rectOf('[aria-label="Choose a chapter"]');
    const direction = rectOf('[aria-label="Japanese writing direction"]');
    return {
      titleOffset: Math.abs(titleCenter - headerCenter),
      jaRight: ja.right,
      chapterLeft: chapter.left,
      chapterRight: chapter.right,
      directionLeft: direction.left,
      jaCenterY: (ja.top + ja.bottom) / 2,
      chapterCenterY: (chapter.top + chapter.bottom) / 2,
      directionCenterY: (direction.top + direction.bottom) / 2,
    };
  });
  expect(headerLayout.titleOffset).toBeLessThan(4);
  expect(headerLayout.jaRight).toBeLessThan(headerLayout.chapterLeft);
  expect(headerLayout.chapterRight).toBeLessThan(headerLayout.directionLeft);
  expect(headerLayout.chapterCenterY).toBeCloseTo(headerLayout.jaCenterY, 0);
  expect(headerLayout.directionCenterY).toBeCloseTo(headerLayout.jaCenterY, 0);

  // Running head shows current verse range on desktop
  await expect(page.locator(".book-head-verses")).toContainText(/^vv\. 1–/);

  // Closing punctuation stays grouped with its preceding gloss token (kinsoku)
  await expect(page.locator("#v1 .book-kinsoku").last()).toContainText(
    "なりき。",
  );

  // Gloss popover opens to the side of the vertical column on desktop
  await page.locator("#v4 .gloss-token").first().click();
  const popover = page.locator("[data-slot=popover-content]");
  await expect(popover).toBeVisible();
  await expect(popover).toHaveAttribute("data-side", /left|right/);
  await page.keyboard.press("Escape");

  // Bookmark & note remain marked on the verse even after selecting another verse
  await page.locator("#v2 .verse-mark").click();
  await foot
    .getByRole("button", { name: "Verse actions for John 1:2" })
    .click();
  await page.getByRole("menuitem", { name: "Bookmark" }).click();
  await foot
    .getByRole("button", { name: /Verse actions for John 1:2/ })
    .click();
  await page.getByRole("menuitem", { name: /Add note or highlight/ }).click();
  await page.getByRole("textbox").fill("Logos study note");
  await page.getByRole("button", { name: "Save note" }).click();
  await page.locator("#v3 .verse-mark").click();
  await expect(page.locator("#v2")).toHaveAttribute("data-bookmarked", "true");
  await expect(page.locator("#v2")).toHaveAttribute("data-noted", "true");

  const kjv = foot.getByRole("button", { name: "KJV", exact: true });
  const bsb = foot.getByRole("button", { name: "BSB", exact: true });
  await expect(kjv).toHaveAttribute("aria-pressed", "true");
  await bsb.click();
  await expect(foot).toContainText("John 1:3");
  await expect(foot.locator(".scripture-en")).toContainText(
    "Through Him all things were made",
  );
  await expect(bsb).toHaveAttribute("aria-pressed", "true");
  const pageRange = sheet.locator(".book-head-verses");
  const originalRange = await pageRange.innerText();
  await page.keyboard.press("p");
  await expect(foot.locator(".scripture-en")).toBeHidden();
  await expect(pageRange).not.toHaveText(originalRange);
  await expect(foot.locator('[aria-pressed="true"]')).toHaveCount(0);
  await kjv.click();
  await expect(foot.locator(".scripture-en")).toContainText(
    "All things were made by him",
  );
  await expect(kjv).toHaveAttribute("aria-pressed", "true");
  // The page turn needs the restored column height and verse boundaries.
  await expect(pageRange).toHaveText(originalRange);

  // PageDown turns pages and the final page links to the next chapter
  await page.keyboard.press("PageDown");
  await expect(page.locator(".book-running-head")).toContainText("Page 2 /");
  const picker = page.getByRole("combobox", { name: "Go to page" });
  const count = await picker.locator("option").count();
  await picker.selectOption({ value: String(count - 1) });
  await expect(
    page.getByRole("link", { name: "Continue to John 2" }),
  ).toBeVisible();
});

test("printing restores full parallel verses, then returns to a single translation", async ({
  page,
}) => {
  await page.goto("/1/");
  await page.getByRole("button", { name: /Vertical Japanese/ }).click();
  await expect(page.locator(".book-foot .scripture-en")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await expect(page.locator("#v51 .scripture-en")).toBeVisible();
  await expect(page.locator(".book-foot")).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await expect(page.locator(".scripture-en")).toHaveCount(1);
  await expect(page.locator(".book-foot .scripture-en")).toBeVisible();
});

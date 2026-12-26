import { expect, test } from "@playwright/test";

test("export ignores the preview URL", async ({ page }) => {
  await page.goto("/1/?ed=kougo");
  const group = page.getByRole("group", { name: "Japanese Bible edition" });
  await expect(group.getByRole("button")).toHaveText(["Taishō", "Meiji"]);
  await expect(group.getByRole("button", { name: /Taishō/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("body")).not.toContainText("Development preview");
});

test.describe("local Kōgo preview", () => {
  const dev = process.env.KOUGO_DEV_URL;
  test.skip(!dev, "Requires the opt-in development server");
  test("switches editions and preserves Kōgo across chapters", async ({
    page,
  }) => {
    await page.goto(`${dev}/1/?ed=kougo#v3`);
    const kougo = page.getByRole("button", { name: /Colloquial Japanese/ });
    await expect(kougo).toHaveAttribute("aria-pressed", "true");
    const verse = page.locator("#v1");
    await expect(verse.locator("rt")).toHaveText([
      "はじ",
      "ことば",
      "ことば",
      "かみ",
      "とも",
      "ことば",
      "かみ",
    ]);
    await expect(page.locator('#v6 [data-g="言"] rt')).toHaveText("い");
    const firstReading = verse.locator("rt").first();
    await expect(firstReading).toBeVisible();
    await page.keyboard.press("f");
    await expect(firstReading).toBeHidden();
    await page.keyboard.press("f");
    await expect(firstReading).toBeVisible();
    await expect(page.locator("article .gloss-token").first()).toBeVisible();

    await page.getByRole("button", { name: "BSB", exact: true }).click();
    await expect(page.locator("article .english-cell").first()).toContainText(
      "In the beginning",
    );
    await page.keyboard.press("]");
    await expect(page).toHaveURL(/\/2\/\?ed=kougo/);
    await expect(kougo).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("e");
    await expect(page).toHaveURL(/\/2\/$/);
    await expect(page.locator("article ruby").first()).toBeVisible();
    await page.keyboard.press("e");
    await expect(page).toHaveURL(/ed=meiji/);
    await page.keyboard.press("e");
    await expect(kougo).toHaveAttribute("aria-pressed", "true");
    await page
      .getByRole("button", { name: "Reading and typography settings" })
      .click();
    await page.getByRole("switch", { name: /Vertical Japanese/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");
    await expect(page.locator("article rt").first()).toBeVisible();
  });
  test("shows Psalm headings and combined verses on mobile", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`${dev}/psalms/23/`);
    await page.getByRole("button", { name: /Colloquial Japanese/ }).click();
    const title = page
      .locator(".scripture-heading")
      .filter({ hasText: "ダビデの歌" });
    await expect(title.locator("rt")).toHaveText("うた");
    await expect(page.locator("#v1 rt")).toHaveText([
      "しゅ",
      "ぼくしゃ",
      "とぼ",
    ]);
    await page.keyboard.press("f");
    await expect(title).toHaveText("ダビデの歌");
    await expect(page.locator("#v1 rt").first()).toBeHidden();
    await page.keyboard.press("f");
    await expect(page.locator("[data-verse-anchor]")).toHaveCount(6);
    await page.keyboard.press("e");
    await expect(page).toHaveURL(/\/psalms\/23\/$/);
    await page.goto(`${dev}/numbers/15/?ed=kougo#v5`);
    await expect(page.locator('[data-verse-anchor="4"]')).toHaveAttribute(
      "data-verse-end",
      "5",
    );
    await expect(page.locator('[data-verse-anchor="6"]')).toBeVisible();
  });
  test("keeps Japanese and English toggles stationary when switching translations", async ({
    page,
  }) => {
    const jaGroup = page.getByRole("group", { name: "Japanese Bible edition" });
    const enGroup = page.getByRole("group", { name: "English translation" });
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 768, height: 800 },
      { width: 680, height: 800 },
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto(`${dev}/1/`);
      const baselineJa = await jaGroup.boundingBox();
      const baselineEn = await enGroup.boundingBox();
      expect(baselineJa).not.toBeNull();
      expect(baselineEn).not.toBeNull();

      for (const action of [
        () => page.getByRole("button", { name: /Meiji/ }).click(),
        () => page.getByRole("button", { name: /Colloquial Japanese/ }).click(),
        () => page.getByRole("button", { name: "BSB", exact: true }).click(),
        () => page.getByRole("button", { name: /Taishō/ }).click(),
        () => page.getByRole("button", { name: "KJV", exact: true }).click(),
      ]) {
        await action();
        expect(await jaGroup.boundingBox()).toEqual(baselineJa);
        expect(await enGroup.boundingBox()).toEqual(baselineEn);
      }
    }
  });
  test("shows English glosses and aligns words bidirectionally with KJV and BSB", async ({
    page,
  }) => {
    await page.goto(`${dev}/1/?ed=kougo`);
    const verse1 = page.locator('[data-verse-anchor="1"]');

    // Hover Japanese word -> highlights matching English word(s) in KJV
    await verse1.locator('.gloss-token[data-g="神"]').first().hover();
    await expect(
      verse1.locator('.en-word[data-aligned="true"]', { hasText: /^God$/ }),
    ).toHaveCount(2);

    // Hover English word -> highlights matching Japanese word(s) in Kōgo
    await verse1
      .locator(".en-word", { hasText: /^Word$/ })
      .first()
      .hover();
    await expect(
      verse1.locator('.gloss-token[data-g="言"][data-aligned="true"]'),
    ).toHaveCount(3);

    // Switch to BSB and verify bidirectional alignment still works
    await page.getByRole("button", { name: "BSB", exact: true }).click();
    await verse1.locator('.gloss-token[data-g="言"]').first().hover();
    await expect(
      verse1.locator('.en-word[data-aligned="true"]', { hasText: /^Word$/ }),
    ).toHaveCount(3);

    // Clicking a Kōgo kanji opens the gloss popover with English definitions
    await verse1.locator('.gloss-token[data-g="神"]').first().click();
    const popover = page.getByRole("dialog");
    await expect(popover).toBeVisible();
    await expect(popover).toContainText(/God/i);
  });
});

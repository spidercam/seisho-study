import { expect, type Locator, type Page, test } from "@playwright/test";

async function holdData(page: Page, pattern: string) {
  const { promise, resolve } = Promise.withResolvers<void>();
  await page.route(pattern, async (route) => {
    await promise;
    await route.continue();
  });
  return resolve;
}

async function rect(locator: Locator) {
  await expect(locator).toBeVisible();
  return locator.evaluate(async (element) => {
    await document.fonts.ready;
    const { x, y, width, height } = element.getBoundingClientRect();
    return [x, y, width, height].map(Math.round);
  });
}

for (const width of [320, 390, 768, 1440]) {
  test.describe(`Loading geometry at ${width}px`, () => {
    test.use({
      viewport: { width, height: 844 },
      reducedMotion: "reduce",
      serviceWorkers: "block",
    });

    const searches = [
      { home: true, query: "light" },
      { home: false, query: "light" },
    ];
    // A short excerpt exercises the single-line case regardless of installed fonts.
    if (width >= 768) searches.push({ home: false, query: "daily bread" });
    for (const { home, query } of searches) {
      test(`${home ? "Home" : "Reader"} search reserves the first result for "${query}"`, async ({
        page,
      }) => {
        const release = await holdData(page, "**/data/search/**");
        await page.goto(home ? "/" : "/1/");
        if (!home) {
          await page.locator("#v1[data-active]").waitFor();
          await page.keyboard.press("/");
        }
        const input = page.getByRole("searchbox");
        await input.fill(query);
        const row = page
          .locator("[role=status]:has([data-slot=skeleton]) > div")
          .first();
        const pending = await rect(row);
        release();
        const result = page.locator(
          home ? "#home-search-hit-0 a" : "#search-hit-0 a",
        );
        await expect.poll(() => rect(result)).toEqual(pending);
        await expect(row).toHaveCount(0);
      });
    }

    test("a single-definition gloss keeps its position and dimensions", async ({
      page,
    }) => {
      const release = await holdData(page, "**/data/g/**");
      await page.goto("/1/");
      await page.locator(".gloss-token[data-g]").first().click();
      const popup = page.locator("[data-slot=popover-content]");
      await expect(popup.locator("[data-slot=skeleton]").first()).toBeVisible();
      const pending = await rect(popup);
      release();
      await expect(
        popup.getByRole("button", { name: /Find all occurrences/ }),
      ).toBeVisible();
      await expect.poll(() => rect(popup)).toEqual(pending);
    });
  });
}

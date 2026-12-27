import { expect, test } from "@playwright/test";

test("browsing chapter grids keeps a recently read chapter available offline", async ({
  page,
  context,
  baseURL,
}) => {
  test.skip(
    baseURL === "http://127.0.0.1:3847",
    "Requires the production service worker",
  );
  await page.goto("/1/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(async () => !!(await caches.match("/1/")));

  for (const path of ["/books/", "/psalms/"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }

  await context.setOffline(true);
  const response = await page.goto("/1/");
  expect(response?.status()).toBe(200);
  await expect(page.locator("#v1")).toContainText("太初");
});

test("a fresh worker can search previously loaded indexes offline", async ({
  page,
  context,
  baseURL,
}) => {
  test.skip(
    baseURL === "http://127.0.0.1:3847",
    "Requires the production service worker",
  );
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  const input = page.getByRole("searchbox");
  await input.fill("light");
  await expect(page.getByText("235 matches", { exact: true })).toBeVisible();
  await page.waitForFunction(
    async () => !!(await caches.match("/data/search/ja-nt.json.gz")),
  );
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await page.reload();
  await input.fill("light");
  await expect(page.getByText("235 matches", { exact: true })).toBeVisible();
  const workerNames = await Promise.all(
    page.workers().map((worker) => worker.evaluate(() => self.name)),
  );
  expect(workerNames).toContain("scripture-search");
  await expect(page.locator("#home-search-hit-0")).toContainText(
    "Matthew 4:16",
  );
});

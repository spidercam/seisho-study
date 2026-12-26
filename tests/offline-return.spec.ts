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

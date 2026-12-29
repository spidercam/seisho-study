import { expect, test } from "@playwright/test";

test("the Books index loads book and chapter routes only on navigation", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(new URL(request.url()).pathname);
  });

  await page.goto("/books/");
  // Give production Link observers time to schedule viewport prefetches.
  await page.waitForLoadState("networkidle");
  const destinations = new Set(
    await page
      .locator("article a")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
  );
  expect(destinations.size).toBe(66 + 1189);
  const idleRequests = requests.filter((path) =>
    destinations.has(path.replace(/[^/]+\.txt$/, "")),
  );
  expect(idleRequests.slice(0, 5)).toEqual([]);

  await page.getByRole("link", { name: "Genesis", exact: true }).click();
  await expect(page).toHaveURL(/\/genesis\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Genesis",
  );
  await page.waitForLoadState("networkidle");
  // The primary "Start reading" link can still warm chapter 1.
  expect(
    requests.filter((path) => /^\/genesis\/(?!1\/)\d+\//.test(path)),
  ).toEqual([]);

  await page.goBack();
  await page
    .getByRole("navigation", { name: "Genesis chapters" })
    .getByRole("link", { name: "2", exact: true })
    .click();
  await expect(page).toHaveURL(/\/genesis\/2\/$/);
  await expect(page.locator("#v1")).toBeVisible();
});

test("jumping to a book brings its chapters into reach on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/books/");
  const jump = page.getByRole("combobox", { name: "Jump to a book" });
  await jump.selectOption("john");
  await page.getByRole("button", { name: "Go", exact: true }).click();
  const book = page.locator("article#john");
  await expect(book).toBeFocused();
  await expect(jump).toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(
    book.getByRole("link", { name: "John", exact: true }),
  ).toBeFocused();
  await expect(
    book.getByRole("link", { name: "1", exact: true }),
  ).toBeInViewport();
});

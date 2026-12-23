import { expect, test } from "@playwright/test";

test.use({ serviceWorkers: "block" });

for (const [edition, index, expected] of [
  ["BSB", "bsb-nt", "record of the genealogy"],
  ["Meiji", "nt-meiji", "アブラハムの裔なる"],
] as const) {
  test(`${edition} search stays in the selected edition and recovers after retry`, async ({
    page,
  }) => {
    await page.route(
      `**/data/search/${index}.json`,
      (route) => route.fulfill({ status: 503 }),
      { times: 1 },
    );
    await page.goto("/");
    await page.getByRole("searchbox").fill("Jesus Christ");
    await page.getByRole("button", { name: "NT", exact: true }).click();
    const first = page.locator("#home-search-hit-0");
    await expect(first).toContainText("The book of the generation");
    await page.getByRole("button", { name: edition, exact: true }).click();
    const retry = page.getByRole("button", { name: "Retry" });
    await expect(retry).toBeVisible();
    await expect(first).toHaveCount(0);
    await retry.click();
    await expect(first).toContainText(expected);
  });
}

test("an index that finishes while deselected is available on return", async ({
  page,
}) => {
  const gate = Promise.withResolvers<void>();
  await page.route("**/data/search/bsb-nt.json", async (route) => {
    await gate.promise;
    await route.continue();
  });
  await page.goto("/");
  await page.getByRole("searchbox").fill("Jesus Christ");
  await page.getByRole("button", { name: "NT", exact: true }).click();
  const bsb = page.getByRole("button", { name: "BSB", exact: true });
  const request = page.waitForRequest("**/data/search/bsb-nt.json");
  await bsb.click();
  await request;
  await page.getByRole("button", { name: "KJV", exact: true }).click();
  const response = page.waitForResponse("**/data/search/bsb-nt.json");
  gate.resolve();
  await (await response).finished();
  await bsb.click();
  await expect(page.locator("#home-search-hit-0")).toContainText(
    "record of the genealogy",
  );
});

test("a failed offline chapter can be retried without marking the book saved", async ({
  page,
}) => {
  await page.route("**/data/g/jude/1.json", (route) =>
    route.fulfill({ status: 503 }),
  );
  await page.goto("/jude/1/");
  await page.keyboard.press("v");
  const library = page.getByRole("dialog", { name: "Study library" });
  await library.getByRole("tab", { name: /Offline/ }).click();
  const save = library.getByRole("button", { name: /Jude 1 chapters/ });
  await save.click();
  await expect(library).toContainText("Download failed (503)");
  await expect(save).toBeEnabled();
  await page.unroute("**/data/g/jude/1.json");
  await save.click();
  await expect(
    library.getByRole("button", { name: /Jude Saved offline/ }),
  ).toBeDisabled();
});

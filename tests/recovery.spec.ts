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
      `**/data/search/${index}.json.gz`,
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
  await page.route("**/data/search/bsb-nt.json.gz", async (route) => {
    await gate.promise;
    await route.continue();
  });
  await page.goto("/");
  await page.getByRole("searchbox").fill("Jesus Christ");
  await page.getByRole("button", { name: "NT", exact: true }).click();
  const bsb = page.getByRole("button", { name: "BSB", exact: true });
  const request = page.waitForRequest("**/data/search/bsb-nt.json.gz");
  await bsb.click();
  await request;
  await page.getByRole("button", { name: "KJV", exact: true }).click();
  const response = page.waitForResponse("**/data/search/bsb-nt.json.gz");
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

for (const home of [true, false]) {
  test(`${home ? "Home" : "Reader"} reference jumps skip full-text indexes`, async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/data/search/")) requests.push(request.url());
    });
    await page.goto(home ? "/" : "/1/");
    if (!home) {
      await page.locator("#v1[data-active]").waitFor();
      await page.keyboard.press("/");
    }
    const input = page.getByRole("searchbox");
    await input.focus();
    await input.pressSequentially("John 3:16");
    const passage = page.locator(
      home ? "#home-search-hit-ref" : "#search-hit-ref",
    );
    await expect(passage).toContainText("John 3:16");
    await input.fill("ヨハネ３：１６");
    await expect(page.getByText("1 passage", { exact: true })).toBeVisible();
    await input.press("Enter");
    await expect(page).toHaveURL(/\/3\/#v16$/);
    expect(requests).toEqual([]);
  });
}

test("kana search reports an incomplete index and retries readings", async ({
  page,
}) => {
  await page.route(
    "**/data/search/nt-readings.json.gz",
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await page.goto("/");
  await page.getByRole("searchbox").fill("ハジメ");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("Reading match").first()).toBeVisible();
});

test("paging and book filters preserve search totals and keyboard selection", async ({
  page,
}) => {
  await page.goto("/1/");
  await page.locator("#v1[data-active]").waitFor();
  await page.keyboard.press("/");
  const dialog = page.getByRole("dialog", { name: "Search scripture" });
  const input = dialog.getByRole("searchbox");
  await input.fill("light");
  const all = dialog.getByRole("button", { name: "All (235)", exact: true });
  await expect(all).toBeVisible();
  await dialog.getByRole("button", { name: "Show more matches" }).click();
  await expect(dialog.locator("#search-hit-119")).toHaveCount(1);
  await input.press("ArrowDown");
  await dialog.getByRole("button", { name: "John (16)", exact: true }).click();
  await expect(dialog.locator("#search-hit-0 a")).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expect(dialog.locator("#search-hit-0")).toContainText("John 1:4");
  await expect(dialog.locator("#search-hit-16")).toHaveCount(0);
  await all.click();
  await expect(dialog.locator("#search-hit-0")).toContainText("Matthew 4:16");
});

test("full-text search downloads only the parallel chunks displayed", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/data/search/"))
      requests.push(request.url().split("/").at(-1) ?? "");
  });
  await page.goto("/1/");
  await page.locator("#v1[data-active]").waitFor();
  await page.keyboard.press("/");
  const dialog = page.getByRole("dialog", { name: "Search scripture" });
  const input = dialog.getByRole("searchbox");
  await input.fill("noresultxyz");
  await expect(dialog.getByText("No matching verses found.")).toBeVisible();
  const english = ["nt", "ot1", "ot2", "ot3", "ot4"].map(
    (key) => `kjv-${key}.json.gz`,
  );
  expect(requests.sort()).toEqual(english);
  await input.fill("light");
  await expect(dialog.locator("#search-hit-0")).toContainText("Matthew 4:16");
  expect(requests).toEqual([...english, "ja-nt.json.gz"]);
  await dialog.getByRole("button", { name: /^Genesis \(/ }).click();
  await expect(dialog.locator("#search-hit-0")).toContainText("Genesis 1:3");
  expect(requests).toEqual([...english, "ja-nt.json.gz", "ja-ot1.json.gz"]);
});

test("Japanese search uses plain files without native decompression", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "DecompressionStream");
  });
  const paths: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/data/search/"))
      paths.push(new URL(request.url()).pathname);
  });
  await page.goto("/");
  await page.getByRole("searchbox").fill("神");
  await expect(page.getByText("3,942 matches")).toBeVisible();
  await expect(page.locator("#home-search-hit-0")).toContainText("Matthew");
  expect(paths).toHaveLength(6);
  expect(paths.every((path) => path.endsWith(".json"))).toBe(true);
  expect(paths.filter((path) => path.includes("kjv-"))).toEqual([
    "/data/search/kjv-nt.json",
  ]);
});

test("full-text search loads indexes in a worker and ignores superseded queries", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = window.fetch;
    window.fetch = (input, init) => {
      if (String(input).includes("/data/search/"))
        throw Error("Unexpected main-thread index load");
      return original(input, init);
    };
  });
  const gate = Promise.withResolvers<void>();
  await page.route("**/data/search/nt-readings.json.gz", async (route) => {
    await gate.promise;
    await route.continue();
  });
  await page.goto("/");
  const input = page.getByRole("searchbox");
  const started = page.waitForRequest("**/data/search/nt-readings.json.gz");
  await input.fill("ハジメ");
  await started;
  await input.fill("light");
  await expect(page.locator("#home-search-hit-0")).toContainText(
    "Matthew 4:16",
  );
  const response = page.waitForResponse("**/data/search/nt-readings.json.gz");
  gate.resolve();
  await (await response).finished();
  await expect(page.getByText("235 matches", { exact: true })).toBeVisible();
  await expect(page.locator("#home-search-hit-0")).toContainText(
    "Matthew 4:16",
  );
});

test("full-text search still works when workers are blocked", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "Worker");
  });
  await page.goto("/");
  await page.getByRole("searchbox").fill("light");
  await expect(page.locator("#home-search-hit-0")).toContainText(
    "Matthew 4:16",
  );
});

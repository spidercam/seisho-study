import { expect, test } from "@playwright/test";

test.use({ serviceWorkers: "block", reducedMotion: "reduce" });
test("shows the modern equivalent of a classical grammar pattern", async ({
  page,
}) => {
  await page.goto("/1/");
  await page.locator("#v1 .grammar-token").first().click();
  await expect(page.locator("[data-slot=popover-content]")).toContainText(
    "だった",
  );
});
test("known words keep lookups and review uses the saved verse", async ({
  page,
}) => {
  await page.goto("/1/");
  const token = page.locator('#v1 [data-g="言|ことば"]').first();
  await token.click();
  await page.getByRole("button", { name: "Mark as known" }).click();
  await page.getByRole("button", { name: /Save .* to vocabulary/ }).click();
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Reading and typography settings" })
    .click();
  await page.getByLabel("Furigana readings").selectOption("unknown");
  await page.reload();
  await expect(token.locator("rt")).toHaveCount(0);
  await expect(page.locator("#v1 rt").first()).toBeVisible();
  await token.click();
  await expect(
    page.getByRole("button", { name: "Known · Undo" }),
  ).toBeVisible();
  await page.goto("/");
  await page.getByRole("link", { name: /Review vocabulary/ }).click();
  const library = page.getByRole("dialog", { name: "Study library" });
  await library.getByRole("button", { name: "Fill in the blank" }).click();
  await expect(library).toContainText("太初に＿＿あり");
  await library.getByRole("button", { name: "Show Answer" }).click();
  await expect(library).toContainText("太初に言あり");
});
test("range sharing, highlights and notes on a phone", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 360, height: 720 });
  await page.goto("/3/");
  await page.locator("#v16 .verse-menu-trigger").click();
  await page.getByRole("menuitem", { name: "Select passage" }).click();
  const panel = page.getByRole("region", { name: "Selected passage" });
  await panel.getByLabel("Through").selectOption({ label: "18" });
  await expect(panel).toBeInViewport({ ratio: 1 });
  await panel.getByLabel("Passage language").selectOption("Japanese");
  await panel.getByText("Copy text").click();
  await expect(panel).toContainText("Passage copied");
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain("John 3:16–18");
  expect(text).not.toContain("KJV");
  expect(text).toMatch(/#v16-18$/);
  await panel.getByLabel("Highlight passage Amber").click();
  await panel.getByText("Add passage note").click();
  await panel.getByRole("textbox").fill("A range note");
  await panel.getByText("Save note").click();
  await page.goto("/3/#v16-18");
  await page.reload();
  await expect(page.locator('[data-highlight="yellow"]')).toHaveCount(3);
  await panel.getByText("Edit passage note").click();
  await expect(panel.getByRole("textbox")).toHaveValue("A range note");
});
test("concordance matches spelling or reading across editions", async ({
  page,
}) => {
  await page.goto("/1/");
  await page.locator('#v1 [data-g="言|ことば"]').first().click();
  await page.getByRole("button", { name: /Find all occurrences/ }).click();
  const dialog = page.getByRole("dialog", { name: "Search scripture" });
  await expect(
    dialog.getByRole("button", { name: "Same word" }),
  ).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Same spelling" }).click();
  await expect(dialog.getByRole("searchbox")).toHaveValue("言");
  await dialog.getByRole("button", { name: "Same reading" }).click();
  await dialog.getByRole("button", { name: "Meiji", exact: true }).click();
  await expect(dialog.getByRole("searchbox")).toHaveValue("ことば");
  await dialog.getByRole("button", { name: /^John \(/ }).click();
  await expect(dialog.locator("#search-hit-0")).toContainText("太初に道");
});

test("backup keeps separate verse and passage notes and recovers old vocabulary context", async ({
  page,
}) => {
  await page.goto("/1/");
  await page.keyboard.press("v");
  const library = page.getByRole("dialog", { name: "Study library" });
  await library.getByRole("tab", { name: "Offline & Backup" }).click();
  const first = { book: "John", chapter: 1, verse: 1 };
  const payload = {
    version: 1,
    knownWords: ["神|かみ"],
    savedWords: [
      {
        ...first,
        key: "言|ことば",
        lemma: "言",
        reading: "ことば",
        senses: ["word"],
      },
    ],
    notes: [
      { ...first, text: "One" },
      { ...first, end: 3, text: "Three" },
    ],
  };
  await library.getByLabel("Import study backup JSON").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(payload)),
  });
  await expect(library).toContainText("2 notes");
  const download = page.waitForEvent("download");
  await library.getByText("Export Backup JSON").click();
  const stream = await (await download).createReadStream();
  let text = "";
  for await (const chunk of stream) text += chunk;
  const backup = JSON.parse(text);
  expect(backup.knownWords).toEqual(payload.knownWords);
  expect(backup.notes).toEqual(
    expect.arrayContaining(
      payload.notes.map((n) => expect.objectContaining(n)),
    ),
  );
  await library.getByRole("tab", { name: /Notes \(2\)/ }).click();
  await library.getByRole("link", { name: /Three/ }).click();
  await expect(page).toHaveURL(/#v1-3$/);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.goto("/1/#review");
  await library.getByRole("button", { name: "Fill in the blank" }).click();
  await expect(library).toContainText("太初に＿＿あり");
});

test("library pages bound each list, reset on search and recover after deletion", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const verses = Array.from({ length: 51 }, (_, i) => ({
      book: "John",
      chapter: 1,
      verse: i + 1,
      savedAt: 1700000000000 - i,
    }));
    localStorage.setItem("seisho-study-bookmarks-v1", JSON.stringify(verses));
    localStorage.setItem(
      "seisho-study-notes-v1",
      JSON.stringify(
        verses.map((v) => ({ ...v, text: "Note", updatedAt: v.savedAt })),
      ),
    );
    localStorage.setItem(
      "seisho-study-highlights-v1",
      JSON.stringify(verses.map((v) => ({ ...v, color: "blue" }))),
    );
    localStorage.setItem(
      "seisho-study-vocab-v1",
      JSON.stringify(
        verses.map((v) => ({
          ...v,
          key: String(v.verse),
          pos: "noun",
          note: "",
          source: "jmdict",
          lemma: `語${v.verse}`,
          reading: "ご",
          senses: ["word"],
        })),
      ),
    );
  });
  await page.goto("/1/");
  await page.keyboard.press("v");
  const library = page.getByRole("dialog", { name: "Study library" });
  const rows = (name: string) =>
    library.getByRole("list", { name, exact: true }).getByRole("listitem");
  const pager = (name: string) =>
    library.getByRole("navigation", { name: `${name} pagination` });
  const next = (name: string) =>
    pager(name).getByRole("button", { name: "Next" });
  await expect(rows("Bookmarks")).toHaveCount(25);
  await next("Bookmarks").press("Enter");
  await expect(pager("Bookmarks")).toContainText("26–50 of 51");
  const search = library.getByLabel("Filter bookmarks");
  await search.fill("John 1:51");
  await expect(rows("Bookmarks")).toHaveCount(1);
  await expect(rows("Bookmarks")).toContainText("John 1:51");
  await search.clear();
  await expect(pager("Bookmarks")).toContainText("1–25 of 51");
  await next("Bookmarks").click();
  await next("Bookmarks").click();
  await expect(next("Bookmarks")).toBeDisabled();
  await library
    .getByRole("button", { name: "Remove bookmark John 1:51" })
    .click();
  await expect(pager("Bookmarks")).toContainText("26–50 of 50");
  await pager("Bookmarks").getByRole("button", { name: "Previous" }).click();
  await expect(pager("Bookmarks")).toContainText("1–25 of 50");

  await library.getByRole("tab", { name: "Notes (102)" }).click();
  await next("Notes").click();
  await expect(pager("Highlights")).toContainText("1–25 of 51");
  await next("Highlights").click();
  await expect(rows("Notes")).toHaveCount(25);
  await expect(rows("Highlights")).toHaveCount(25);
  await library.getByLabel("Filter notes and highlights").fill("John");
  for (const name of ["Notes", "Highlights"])
    await expect(pager(name)).toContainText("1–25 of 51");

  await library.getByRole("tab", { name: "Vocabulary (51)" }).click();
  await expect(rows("Vocabulary")).toHaveCount(25);
  const download = page.waitForEvent("download");
  await library.getByRole("button", { name: "CSV" }).click();
  let csv = "";
  for await (const chunk of await (await download).createReadStream())
    csv += chunk;
  expect(csv).toContain("語51");
  await next("Vocabulary").click();
  await rows("Vocabulary").first().getByRole("link").click();
  await expect(page).toHaveURL(/#v26$/);
});

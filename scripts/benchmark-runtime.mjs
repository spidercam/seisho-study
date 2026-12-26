// Run against a production export served by node scripts/serve-out.mjs.
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { bookNames } from "../src/lib/chapter.ts";

const baseURL = `http://127.0.0.1:${process.env.PORT ?? 4173}`;
const browser = await chromium.launch();
async function grid(path, slow = false) {
  const page = await browser.newPage({ baseURL });
  await page.addInitScript(() =>
    performance.setResourceTimingBufferSize(20000),
  );
  if (slow) {
    const session = await page.context().newCDPSession(page);
    await session.send("Network.enable");
    await session.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 150,
      downloadThroughput: 375000,
      uploadThroughput: 100000,
    });
  }
  await page.goto(path);
  // Fixed observation window includes idle prefetch. Count visible page
  // responses once, even when the service worker also requests the URL.
  await page.waitForTimeout(5000);
  const stats = await page.evaluate(() => {
    const resources = performance.getEntriesByType("resource");
    const routes = resources.filter((r) =>
      new URL(r.name).pathname.endsWith(".txt"),
    );
    return {
      requests: resources.length,
      routes: routes.length,
      routeBytes: routes.reduce((n, r) => n + r.decodedBodySize, 0),
      lastResponseMs: Math.round(
        Math.max(...resources.map((r) => r.responseEnd)),
      ),
    };
  });
  console.log({ path, slow, ...stats });
  await page.close();
}

async function offlineReturn() {
  const page = await browser.newPage({ baseURL });
  await page.goto("/1/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(async () => !!(await caches.match("/1/")));
  await page.goto("/books/");
  await page.waitForTimeout(5000);
  await page.context().setOffline(true);
  const response = await page.goto("/1/");
  console.log({ offlineReturn: response.status(), title: await page.title() });
  await page.close();
}

async function library(count, cpu) {
  const rows = [];
  for (const key of ["nt", "ot1", "ot2", "ot3", "ot4"]) {
    const file = new URL(`../out/data/search/ja-${key}.json`, import.meta.url);
    for (const [b, chapters] of JSON.parse(readFileSync(file, "utf8"))) {
      for (const [index, verses] of chapters.entries()) {
        for (const [verse, text] of verses)
          rows.push({
            book: bookNames[b],
            chapter: index + 1,
            verse,
            snippet: text.slice(0, 35),
            savedAt: 1700000000000,
          });
      }
    }
    if (rows.length >= count) break;
  }
  const page = await browser.newPage({ baseURL, serviceWorkers: "block" });
  await page.addInitScript(
    (items) => {
      localStorage.setItem("seisho-study-bookmarks-v1", JSON.stringify(items));
      window.addEventListener(
        "keydown",
        (event) => {
          if (event.key !== "v") return;
          const start = performance.now();
          window.openMs = null;
          function check() {
            if (document.querySelector("[role=dialog] li")) {
              requestAnimationFrame(() => {
                window.openMs = Math.round(performance.now() - start);
              });
            } else requestAnimationFrame(check);
          }
          requestAnimationFrame(check);
        },
        true,
      );
    },
    rows.slice(0, count),
  );
  await page.goto("/1/");
  await page.waitForSelector("#v1[data-active]");
  await page.waitForTimeout(600);
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  async function heap() {
    await session.send("HeapProfiler.collectGarbage");
    return (await session.send("Runtime.getHeapUsage")).usedSize;
  }
  const before = await heap();
  async function open() {
    await page.keyboard.press("v");
    await page.waitForFunction(() => window.openMs != null);
    return page.evaluate(() => window.openMs);
  }
  const coldMs = await open();
  const addedMB = Math.round(((await heap()) - before) / 1e5) / 10;
  const mounted = await page.locator("[role=dialog] li").count();
  const warmMs = [];
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Escape");
    await page.waitForSelector("[role=dialog]", { state: "detached" });
    await page.waitForTimeout(300);
    warmMs.push(await open());
  }
  console.log({
    count,
    cpu,
    mounted,
    addedMB,
    coldMs,
    warmMs,
    medianMs: [...warmMs].sort((a, b) => a - b)[2],
  });
  await page.close();
}
try {
  await grid("/books/");
  await grid("/psalms/");
  await grid("/books/", true);
  await offlineReturn();
  await library(10, 1);
  await library(20000, 1);
  await library(5000, 4);
} finally {
  await browser.close();
}

try {
  importScripts("./sw-version.js");
} catch {
  // Fallback when sw-version.js has not been generated.
}

const CACHE_PREFIX = "seisho-study-";
const CACHE_VERSION = self.__SW_CACHE_VERSION || "seisho-study-v2";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const DATA_CACHE = `${CACHE_VERSION}-data`;
const PAGE_CACHE = `${CACHE_VERSION}-pages`;
const PINNED_CACHE = "seisho-study-pinned-v1";

const MAX_STATIC_ENTRIES = 240;
const MAX_DATA_ENTRIES = 200;
const MAX_PAGE_ENTRIES = 160;

function offlineHtml(base) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Offline — Seisho Study</title>
<style>
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #f5f7f6; color: #19213d; display: grid; place-items: center; min-height: 100vh; padding: 1.5rem; }
  @media (prefers-color-scheme: dark) { body { background: #12192f; color: #e4e8e4; } a { color: #87aede; } }
  main { max-width: 28rem; text-align: center; line-height: 1.6; }
  h1 { font-size: 1.5rem; margin: 0 0 0.75rem; }
  p { margin: 0 0 1.25rem; opacity: 0.82; }
  a { display: inline-block; padding: 0.6rem 1.2rem; border-radius: 0.5rem; background: #3e60bc; color: #fff; text-decoration: none; font-weight: 500; }
</style>
</head>
<body>
<main>
  <h1>You’re offline</h1>
  <p>This chapter hasn’t been cached on your device yet. Reconnect to load it, or return to a previously visited passage.</p>
  <a href="${base}/">Return to reader</a>
</main>
</body>
</html>`;
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  const excess = keys.length - maxEntries;
  await Promise.all(keys.slice(0, excess).map((key) => cache.delete(key)));
}

function scopeBasePath() {
  return new URL(self.registration.scope).pathname.replace(/\/$/, "");
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(Promise.resolve());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith(CACHE_PREFIX) &&
                !key.startsWith(CACHE_VERSION) &&
                key !== PINNED_CACHE,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const base = scopeBasePath();

  // Content-hashed static assets (JS, CSS, WOFF2 font slices): cache-first.
  if (url.pathname.startsWith(`${base}/_next/static/`)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) {
          event.waitUntil(
            cache
              .put(request, response.clone())
              .then(() => trimCache(STATIC_CACHE, MAX_STATIC_ENTRIES)),
          );
        }
        return response;
      }),
    );
    return;
  }

  // Unhashed WASM search scanner: stale-while-revalidate in STATIC_CACHE.
  if (url.pathname.startsWith(`${base}/wasm/`)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response.ok) {
              event.waitUntil(
                cache
                  .put(request, response.clone())
                  .then(() => trimCache(STATIC_CACHE, MAX_STATIC_ENTRIES)),
              );
            }
            return response;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }

        const fresh = await networkPromise;
        return fresh ?? new Response("Offline", { status: 503 });
      }),
    );
    return;
  }

  // Lazy JSON assets (glosses, Meiji NT, BSB, search buckets): stale-while-revalidate.
  if (url.pathname.startsWith(`${base}/data/`)) {
    event.respondWith(
      caches.open(DATA_CACHE).then(async (cache) => {
        const pinnedCache = await caches.open(PINNED_CACHE);
        const cached =
          (await cache.match(request)) ?? (await pinnedCache.match(request));
        const networkPromise = fetch(request)
          .then((response) => {
            if (response.ok) {
              event.waitUntil(
                cache
                  .put(request, response.clone())
                  .then(() => trimCache(DATA_CACHE, MAX_DATA_ENTRIES)),
              );
            }
            return response;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }

        const fresh = await networkPromise;
        return (
          fresh ??
          new Response(JSON.stringify({ error: "Offline" }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          })
        );
      }),
    );
    return;
  }

  // Chapter HTML pages and Next.js RSC payloads: network-first with offline fallback.
  if (request.mode === "navigate" || url.pathname.endsWith(".txt")) {
    event.respondWith(
      caches.open(PAGE_CACHE).then(async (cache) => {
        try {
          const response = await fetch(request);
          if (response.ok) {
            event.waitUntil(
              cache
                .put(request, response.clone())
                .then(() => trimCache(PAGE_CACHE, MAX_PAGE_ENTRIES)),
            );
          }
          return response;
        } catch {
          const pinnedCache = await caches.open(PINNED_CACHE);
          const cached =
            (await cache.match(request)) ??
            (await pinnedCache.match(request)) ??
            (request.mode === "navigate"
              ? ((await cache.match(request, { ignoreSearch: true })) ??
                (await pinnedCache.match(request, { ignoreSearch: true })))
              : undefined);
          if (cached) return cached;
          if (request.mode === "navigate") {
            return new Response(offlineHtml(base), {
              status: 503,
              headers: { "Content-Type": "text/html; charset=utf-8" },
            });
          }
          return new Response("Offline", { status: 503 });
        }
      }),
    );
  }
});

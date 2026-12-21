const STATIC_CACHE = "daymark-static-v2";
const PAGE_CACHE = "daymark-pages-v2";

const PRECACHE_STATIC = [
  "/manifest.webmanifest",
  "/icons/daymark.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-192.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

const PRECACHE_PAGES = ["/offline"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      caches
        .open(STATIC_CACHE)
        .then((cache) =>
          Promise.allSettled(PRECACHE_STATIC.map((url) => cache.add(url)))
        ),
      caches
        .open(PAGE_CACHE)
        .then((cache) =>
          Promise.allSettled(PRECACHE_PAGES.map((url) => cache.add(url)))
        ),
    ]).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE && key !== PAGE_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "CLEAR_PRIVATE_CACHES") {
    event.waitUntil(
      caches.open(PAGE_CACHE).then(async (cache) => {
        const keys = await cache.keys();
        await Promise.all(
          keys
            .filter((req) => !new URL(req.url).pathname.startsWith("/offline"))
            .map((req) => cache.delete(req))
        );
      })
    );
    return;
  }

  if (data.type === "CACHE_URLS" && Array.isArray(data.urls)) {
    event.waitUntil(
      caches.open(PAGE_CACHE).then(async (cache) => {
        for (const rawUrl of data.urls) {
          try {
            const url = new URL(rawUrl, self.location.origin);
            if (url.origin !== self.location.origin) continue;
            const res = await fetch(url.pathname + url.search, {
              credentials: "same-origin",
              headers: { Accept: "text/html" },
            });
            if (res.ok && res.type === "basic" && !res.redirected) {
              await cache.put(url.pathname, res.clone());
              // Also extract & warm any /_next/static assets referenced in this HTML
              const html = await res.text();
              const matches = html.match(/\/_next\/static\/[^"'\\\s)]+/g) || [];
              const staticCache = await caches.open(STATIC_CACHE);
              const unique = [...new Set(matches)].slice(0, 60);
              await Promise.allSettled(
                unique.map(async (assetUrl) => {
                  const hit = await staticCache.match(assetUrl);
                  if (!hit) {
                    const assetRes = await fetch(assetUrl);
                    if (assetRes.ok) {
                      await staticCache.put(assetUrl, assetRes);
                    }
                  }
                })
              );
            }
          } catch {
            // ignore individual prefetch failures when offline or transient
          }
        }
      })
    );
  }
});

// Background Sync support on Android Chrome
self.addEventListener("sync", (event) => {
  if (event.tag === "daymark-sync") {
    event.waitUntil(
      self.clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((clients) => {
          for (const client of clients) {
            client.postMessage({ type: "RUN_SYNC" });
          }
        })
    );
  }
});

function matchCachedPage(pathname) {
  return caches.open(PAGE_CACHE).then(async (cache) => {
    const exact = await cache.match(pathname);
    if (exact) return exact;
    const todayFallback =
      pathname !== "/" && pathname !== "/login" && pathname !== "/signup"
        ? await cache.match("/today")
        : null;
    if (todayFallback) return todayFallback;
    return (await cache.match("/offline")) || Response.error();
  });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // API reads/writes are managed directly by Daymark's IndexedDB offline engine
  if (url.pathname.startsWith("/api/")) {
    return;
  }

  // Immutable static bundles, fonts, and icons: Cache-first
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok) {
            await cache.put(request, response.clone());
          }
          return response;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // HTML page navigations (e.g., opening /today in Android Airplane Mode):
  // Network-first, cache the latest HTML by pathname, fallback cleanly offline.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok && response.type === "basic" && !response.redirected) {
            const cache = await caches.open(PAGE_CACHE);
            await cache.put(url.pathname, response.clone());
          }
          return response;
        } catch {
          return matchCachedPage(url.pathname);
        }
      })()
    );
    return;
  }

  // RSC / Next.js flight payloads: network-first with cache fallback
  if (url.searchParams.has("_rsc") || request.headers.get("RSC") === "1") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok) {
            const cache = await caches.open(PAGE_CACHE);
            await cache.put(request, response.clone());
          }
          return response;
        } catch {
          const cache = await caches.open(PAGE_CACHE);
          const cached = await cache.match(request);
          return cached || new Response("", { status: 503 });
        }
      })()
    );
  }
});

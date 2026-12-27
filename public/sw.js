/**
 * StudentHub PIET Jaipur — Auditable Service Worker
 *
 * SECURITY INVARIANT:
 * This Service Worker caches ONLY non-sensitive static shell assets
 * (`/_next/static/*`, `/icons/*`, `/manifest.webmanifest`, `/offline`, `/favicon.ico`).
 *
 * It strictly bypasses caching (network-only) for:
 * - All `/api/*` routes (signed URLs, attachment uploads/deletes, CSV exports)
 * - All `/auth/*` routes
 * - All authenticated portal routes (`/student*`, `/teacher*`, `/admin*`, `/login`, `/unauthorized`)
 * - All cross-origin requests (including all Supabase DB/Auth/Storage/signed URLs)
 * - Any request with `Authorization`, `Next-Action`, `RSC`, `?_rsc=`, or non-GET method
 * - Any response with `Cache-Control: no-store` or `private`, or `Set-Cookie`
 *
 * Mirrored and unit-tested in `src/lib/pwa/cache-policy.ts`.
 */

const STATIC_CACHE_VERSION = "v1";
const STATIC_CACHE_NAME = `studenthub-static-${STATIC_CACHE_VERSION}`;
const OFFLINE_URL = "/offline";

const STATIC_PRECACHE_URLS = [
  OFFLINE_URL,
  "/manifest.webmanifest",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/icons/icon-maskable-512x512.png",
  "/icons/apple-touch-icon.png",
];

const FORBIDDEN_PATH_PREFIXES = [
  "/api",
  "/auth",
  "/student",
  "/teacher",
  "/admin",
  "/unauthorized",
  "/login",
];

const ALLOWED_STATIC_PREFIXES = ["/_next/static/", "/icons/"];

const ALLOWED_STATIC_EXACT_PATHS = new Set([
  "/manifest.webmanifest",
  OFFLINE_URL,
  "/favicon.ico",
]);

function isSupabaseHost(hostname) {
  const lower = hostname.toLowerCase();
  return (
    lower.endsWith(".supabase.co") ||
    lower.endsWith(".supabase.in") ||
    lower.endsWith(".supabase.net") ||
    lower === "supabase.co"
  );
}

function shouldCacheRequest(request) {
  if (!request || request.method !== "GET") {
    return false;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(request.url);
  } catch {
    return false;
  }

  if (parsedUrl.origin !== self.location.origin) {
    return false;
  }

  if (isSupabaseHost(parsedUrl.hostname)) {
    return false;
  }

  if (
    request.headers.has("authorization") ||
    request.headers.has("next-action") ||
    request.headers.has("rsc") ||
    parsedUrl.searchParams.has("_rsc")
  ) {
    return false;
  }

  const pathname = parsedUrl.pathname;

  if (pathname === "/sw.js") {
    return false;
  }

  for (const prefix of FORBIDDEN_PATH_PREFIXES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return false;
    }
  }

  if (ALLOWED_STATIC_EXACT_PATHS.has(pathname)) {
    return true;
  }

  for (const prefix of ALLOWED_STATIC_PREFIXES) {
    if (pathname.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

function shouldCacheResponse(response) {
  if (!response || response.status !== 200 || response.type !== "basic") {
    return false;
  }

  const cacheControl = (response.headers.get("cache-control") || "").toLowerCase();
  if (cacheControl.includes("no-store") || cacheControl.includes("private")) {
    return false;
  }

  if (response.headers.has("set-cookie")) {
    return false;
  }

  return true;
}

function isOfflineFallbackEligible(request) {
  if (!request || request.method !== "GET") {
    return false;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(request.url);
  } catch {
    return false;
  }

  if (parsedUrl.origin !== self.location.origin) {
    return false;
  }

  if (
    parsedUrl.pathname === "/api" ||
    parsedUrl.pathname.startsWith("/api/") ||
    parsedUrl.pathname === "/auth" ||
    parsedUrl.pathname.startsWith("/auth/")
  ) {
    return false;
  }

  if (request.mode === "navigate") {
    return true;
  }

  const accept = request.headers.get("accept") || "";
  return accept.includes("text/html");
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (!event.data || typeof event.data !== "object") {
    return;
  }

  if (event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if (event.data.type === "CLEAR_CACHES") {
    event.waitUntil(
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
        .then(() =>
          caches
            .open(STATIC_CACHE_NAME)
            .then((cache) => cache.addAll(STATIC_PRECACHE_URLS))
            .catch(() => undefined),
        ),
    );
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Strictly network-only for all non-allowlisted / sensitive / authenticated requests
  if (!shouldCacheRequest(request)) {
    if (isOfflineFallbackEligible(request)) {
      event.respondWith(
        fetch(request).catch(async () => {
          const cache = await caches.open(STATIC_CACHE_NAME);
          const fallback = await cache.match(OFFLINE_URL);
          if (fallback) {
            return fallback;
          }
          return new Response("You are currently offline.", {
            status: 503,
            headers: {
              "Content-Type": "text/plain; charset=utf-8",
              "Cache-Control": "no-store, private",
            },
          });
        }),
      );
    }
    return;
  }

  // Static allowlisted shell assets: cache-first with safe response check
  event.respondWith(
    caches.open(STATIC_CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) {
        return cached;
      }

      const networkResponse = await fetch(request);
      if (shouldCacheResponse(networkResponse)) {
        await cache.put(request, networkResponse.clone());
      }
      return networkResponse;
    }),
  );
});

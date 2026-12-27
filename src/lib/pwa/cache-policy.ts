/**
 * Pure, auditable PWA Service Worker cache policy for PIET StudentHub.
 *
 * CRITICAL SECURITY BOUNDARY:
 * - ONLY non-sensitive static shell assets may ever be cached.
 * - Authenticated portal routes, API routes, Auth routes, Supabase URLs,
 *   signed URLs, RSC/Server Action payloads, Authorization requests, non-GET
 *   methods, and `no-store`/`private` responses MUST NEVER be cached.
 *
 * These exact rules are mirrored in `public/sw.js`.
 */

export const STATIC_CACHE_VERSION = "v1";
export const STATIC_CACHE_NAME = `studenthub-static-${STATIC_CACHE_VERSION}`;

export const STATIC_PRECACHE_URLS = [
  "/offline",
  "/manifest.webmanifest",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/icons/icon-maskable-512x512.png",
  "/icons/apple-touch-icon.png",
] as const;

export const FORBIDDEN_PATH_PREFIXES = [
  "/api",
  "/auth",
  "/student",
  "/teacher",
  "/admin",
  "/unauthorized",
  "/login",
] as const;

export const ALLOWED_STATIC_PREFIXES = ["/_next/static/", "/icons/"] as const;

export const ALLOWED_STATIC_EXACT_PATHS = new Set<string>([
  "/manifest.webmanifest",
  "/offline",
  "/favicon.ico",
]);

export interface CacheRequestDescriptor {
  url: string;
  origin: string;
  method?: string;
  mode?: string;
  headers?: Record<string, string | undefined>;
}

export interface CacheResponseDescriptor {
  status: number;
  type?: string;
  headers?: Record<string, string | undefined>;
}

function getHeaderCaseInsensitive(
  headers: Record<string, string | undefined> | undefined,
  targetName: string,
): string | undefined {
  if (!headers) return undefined;
  const lower = targetName.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lower) {
      return value;
    }
  }
  return undefined;
}

function isSupabaseHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower.endsWith(".supabase.co") ||
    lower.endsWith(".supabase.in") ||
    lower.endsWith(".supabase.net") ||
    lower === "supabase.co"
  );
}

/**
 * Returns true ONLY if the request is a non-sensitive static shell asset
 * safe to read from / write to the Service Worker static cache.
 */
export function shouldCacheRequest(req: CacheRequestDescriptor): boolean {
  const method = (req.method ?? "GET").toUpperCase();
  if (method !== "GET") {
    return false;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(req.url, req.origin);
  } catch {
    return false;
  }

  // Strictly same-origin only (blocks all Supabase, Google OAuth, and external URLs)
  if (parsedUrl.origin !== req.origin) {
    return false;
  }

  // Belt-and-suspenders check against Supabase hostnames
  if (isSupabaseHost(parsedUrl.hostname)) {
    return false;
  }

  // Never cache requests carrying auth credentials or Next.js RSC/Server Action payloads
  if (getHeaderCaseInsensitive(req.headers, "authorization")) {
    return false;
  }
  if (getHeaderCaseInsensitive(req.headers, "next-action")) {
    return false;
  }
  const rscHeader = getHeaderCaseInsensitive(req.headers, "rsc");
  if (rscHeader && rscHeader.trim() !== "") {
    return false;
  }
  if (parsedUrl.searchParams.has("_rsc")) {
    return false;
  }

  const pathname = parsedUrl.pathname;

  // Never cache the Service Worker script itself
  if (pathname === "/sw.js") {
    return false;
  }

  // Explicitly deny all API, Auth, and authenticated portal paths
  for (const prefix of FORBIDDEN_PATH_PREFIXES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return false;
    }
  }

  // Allowlist-only static shell assets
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

/**
 * Returns true ONLY if the HTTP response is safe to store in the static cache.
 * Rejects non-200, opaque/cors responses, `no-store`/`private` directives, and
 * responses setting cookies.
 */
export function shouldCacheResponse(res: CacheResponseDescriptor): boolean {
  if (res.status !== 200) {
    return false;
  }

  if (res.type && res.type !== "basic") {
    return false;
  }

  const cacheControl = getHeaderCaseInsensitive(res.headers, "cache-control");
  if (cacheControl) {
    const normalized = cacheControl.toLowerCase();
    if (normalized.includes("no-store") || normalized.includes("private")) {
      return false;
    }
  }

  const setCookie = getHeaderCaseInsensitive(res.headers, "set-cookie");
  if (setCookie && setCookie.trim() !== "") {
    return false;
  }

  return true;
}

/**
 * Returns true if a failed network navigation may safely fall back to the
 * static `/offline` page without caching the requested route.
 */
export function isOfflineFallbackEligible(req: CacheRequestDescriptor): boolean {
  const method = (req.method ?? "GET").toUpperCase();
  if (method !== "GET") {
    return false;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(req.url, req.origin);
  } catch {
    return false;
  }

  if (parsedUrl.origin !== req.origin) {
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

  if (req.mode === "navigate") {
    return true;
  }

  const accept = getHeaderCaseInsensitive(req.headers, "accept") ?? "";
  return accept.includes("text/html");
}

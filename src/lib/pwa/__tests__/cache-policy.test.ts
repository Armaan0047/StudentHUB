import { describe, expect, it } from "vitest";
import {
  isOfflineFallbackEligible,
  shouldCacheRequest,
  shouldCacheResponse,
  STATIC_CACHE_NAME,
  STATIC_PRECACHE_URLS,
} from "@/lib/pwa/cache-policy";

const ORIGIN = "https://studenthub.piet.edu";

describe("PWA Cache Policy — Strict Security Boundary", () => {
  it("exports static cache metadata and precache allowlist without any portal/API routes", () => {
    expect(STATIC_CACHE_NAME).toMatch(/^studenthub-static-v\d+$/);
    expect(STATIC_PRECACHE_URLS).toContain("/offline");
    expect(STATIC_PRECACHE_URLS).toContain("/manifest.webmanifest");
    for (const url of STATIC_PRECACHE_URLS) {
      expect(url.startsWith("/api")).toBe(false);
      expect(url.startsWith("/auth")).toBe(false);
      expect(url.startsWith("/student")).toBe(false);
      expect(url.startsWith("/teacher")).toBe(false);
      expect(url.startsWith("/admin")).toBe(false);
    }
  });

  it("allows caching ONLY non-sensitive static shell assets", () => {
    const cacheablePaths = [
      "/_next/static/chunks/main-123.js",
      "/_next/static/css/app-456.css",
      "/icons/icon-192x192.png",
      "/icons/icon-512x512.png",
      "/icons/icon-maskable-512x512.png",
      "/icons/apple-touch-icon.png",
      "/manifest.webmanifest",
      "/offline",
      "/favicon.ico",
    ];

    for (const path of cacheablePaths) {
      expect(
        shouldCacheRequest({
          url: `${ORIGIN}${path}`,
          origin: ORIGIN,
          method: "GET",
        }),
      ).toBe(true);
    }
  });

  it("strictly NEVER caches /api/*, /auth/*, /student*, /teacher*, /admin*, /login, or /sw.js", () => {
    const forbiddenPaths = [
      "/api/attachments/123e4567-e89b-12d3-a456-426614174000/signed-url",
      "/api/teacher/attachments",
      "/api/teacher/attachments/123e4567-e89b-12d3-a456-426614174000",
      "/api/teacher/submissions/export?targetType=assignment&targetId=123",
      "/auth/callback?code=abc",
      "/auth/sign-out",
      "/student",
      "/student/assignments",
      "/student/labs",
      "/student/submissions",
      "/teacher",
      "/teacher/assignments",
      "/teacher/labs",
      "/teacher/submissions",
      "/admin",
      "/admin/academics",
      "/admin/users",
      "/admin/mappings",
      "/login",
      "/unauthorized",
      "/sw.js",
      "/",
    ];

    for (const path of forbiddenPaths) {
      expect(
        shouldCacheRequest({
          url: `${ORIGIN}${path}`,
          origin: ORIGIN,
          method: "GET",
        }),
      ).toBe(false);
    }
  });

  it("strictly NEVER caches cross-origin or Supabase URLs (DB, Auth, Storage, signed URLs)", () => {
    const externalUrls = [
      "https://xyzproject.supabase.co/rest/v1/submissions?select=*",
      "https://xyzproject.supabase.co/auth/v1/token",
      "https://xyzproject.supabase.co/storage/v1/object/sign/academic-materials/sections/sec-a/file.pdf?token=secret",
      "https://accounts.google.com/o/oauth2/v2/auth",
      "https://cdn.example.com/icons/icon-192x192.png",
    ];

    for (const url of externalUrls) {
      expect(
        shouldCacheRequest({
          url,
          origin: ORIGIN,
          method: "GET",
        }),
      ).toBe(false);
    }
  });

  it("strictly NEVER caches non-GET methods, Authorization headers, Next-Action, or RSC payloads", () => {
    expect(
      shouldCacheRequest({
        url: `${ORIGIN}/_next/static/chunks/app.js`,
        origin: ORIGIN,
        method: "POST",
      }),
    ).toBe(false);

    expect(
      shouldCacheRequest({
        url: `${ORIGIN}/_next/static/chunks/app.js`,
        origin: ORIGIN,
        method: "GET",
        headers: { Authorization: "Bearer secret-jwt" },
      }),
    ).toBe(false);

    expect(
      shouldCacheRequest({
        url: `${ORIGIN}/_next/static/chunks/app.js`,
        origin: ORIGIN,
        method: "GET",
        headers: { "Next-Action": "action-id" },
      }),
    ).toBe(false);

    expect(
      shouldCacheRequest({
        url: `${ORIGIN}/offline`,
        origin: ORIGIN,
        method: "GET",
        headers: { RSC: "1" },
      }),
    ).toBe(false);

    expect(
      shouldCacheRequest({
        url: `${ORIGIN}/offline?_rsc=abc123`,
        origin: ORIGIN,
        method: "GET",
      }),
    ).toBe(false);
  });

  it("rejects caching responses with no-store, private, Set-Cookie, non-200, or non-basic type", () => {
    expect(
      shouldCacheResponse({
        status: 200,
        type: "basic",
        headers: { "Cache-Control": "public, max-age=31536000, immutable" },
      }),
    ).toBe(true);

    expect(
      shouldCacheResponse({
        status: 200,
        type: "basic",
        headers: { "Cache-Control": "no-store, private" },
      }),
    ).toBe(false);

    expect(
      shouldCacheResponse({
        status: 200,
        type: "basic",
        headers: { "Cache-Control": "private, max-age=60" },
      }),
    ).toBe(false);

    expect(
      shouldCacheResponse({
        status: 200,
        type: "basic",
        headers: { "Set-Cookie": "sb-access-token=xyz; HttpOnly" },
      }),
    ).toBe(false);

    expect(
      shouldCacheResponse({
        status: 206,
        type: "basic",
      }),
    ).toBe(false);

    expect(
      shouldCacheResponse({
        status: 200,
        type: "opaque",
      }),
    ).toBe(false);
  });

  it("allows offline HTML fallback only for same-origin non-API/non-Auth GET navigations", () => {
    expect(
      isOfflineFallbackEligible({
        url: `${ORIGIN}/student/assignments`,
        origin: ORIGIN,
        method: "GET",
        mode: "navigate",
      }),
    ).toBe(true);

    expect(
      isOfflineFallbackEligible({
        url: `${ORIGIN}/api/teacher/submissions/export`,
        origin: ORIGIN,
        method: "GET",
        mode: "navigate",
      }),
    ).toBe(false);

    expect(
      isOfflineFallbackEligible({
        url: `${ORIGIN}/auth/callback`,
        origin: ORIGIN,
        method: "GET",
        mode: "navigate",
      }),
    ).toBe(false);

    expect(
      isOfflineFallbackEligible({
        url: "https://xyz.supabase.co/rest/v1/profiles",
        origin: ORIGIN,
        method: "GET",
        mode: "navigate",
      }),
    ).toBe(false);
  });
});

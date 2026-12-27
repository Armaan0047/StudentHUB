"use client";

import * as React from "react";

/**
 * Clears all Service Worker / Cache Storage entries and re-seeds only the
 * static offline shell. Called on sign-out to guarantee zero user data
 * remains in any browser cache.
 */
export async function clearPwaCaches(): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "CLEAR_CACHES" });
    }
  } catch {
    // Ignore SW messaging failures
  }

  try {
    if ("caches" in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    }
  } catch {
    // Ignore Cache Storage API failures in restricted environments
  }
}

export function PwaRegister() {
  React.useEffect(() => {
    if (typeof window === "undefined") return;

    // If redirected here after sign-out, ensure runtime caches are purged cleanly.
    const params = new URLSearchParams(window.location.search);
    if (params.get("signed_out") === "1") {
      void clearPwaCaches();
    }

    if (!("serviceWorker" in navigator)) return;

    const register = async () => {
      try {
        await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
      } catch {
        // Non-fatal: app remains fully functional without Service Worker
      }
    };

    if (document.readyState === "complete") {
      void register();
    } else {
      window.addEventListener("load", register, { once: true });
      return () => window.removeEventListener("load", register);
    }
  }, []);

  return null;
}

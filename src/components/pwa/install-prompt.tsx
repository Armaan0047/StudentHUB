"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export const INSTALL_DISMISS_STORAGE_KEY =
  "studenthub_pwa_install_dismissed_v1";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export function InstallPrompt() {
  const pathname = usePathname();
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = React.useState(true);
  const [installing, setInstalling] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    // Hide if already running as installed standalone PWA
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;

    if (isStandalone) {
      setDismissed(true);
      return;
    }

    let wasDismissed = false;
    try {
      wasDismissed =
        window.localStorage.getItem(INSTALL_DISMISS_STORAGE_KEY) === "1";
    } catch {
      wasDismissed = false;
    }
    setDismissed(wasDismissed);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setDismissed(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (!deferredPrompt || dismissed || pathname === "/offline") {
    return null;
  }

  async function handleInstall() {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
        setDismissed(true);
      }
    } finally {
      setInstalling(false);
    }
  }

  function handleDismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(INSTALL_DISMISS_STORAGE_KEY, "1");
    } catch {
      // Ignore storage errors in private browsing
    }
  }

  return (
    <div
      role="region"
      aria-label="Install StudentHub app"
      className="fixed right-4 bottom-20 left-4 z-40 mx-auto max-w-md rounded-2xl border border-navy/20 bg-surface p-3.5 shadow-[var(--shadow-elevated)] lg:bottom-5 lg:left-auto"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-ink">
            Install StudentHub PIET
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Add to your home screen for quick access. Live academic data always
            stays server-verified and is never cached offline.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install banner"
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-subtle hover:text-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleDismiss}
        >
          Not now
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={handleInstall}
          isLoading={installing}
          loadingLabel="Opening..."
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Install App
        </Button>
      </div>
    </div>
  );
}

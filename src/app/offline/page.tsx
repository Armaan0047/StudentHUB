import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, ShieldCheck, WifiOff } from "lucide-react";
import { OfflineRetryButton } from "@/components/pwa/offline-retry-button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Offline",
  description:
    "You are currently offline. Reconnect to access live PIET StudentHub academic records.",
};

export default function OfflinePage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-10 text-ink sm:px-6">
      <main id="main-content" tabIndex={-1} className="w-full max-w-md">
        <Card className="shadow-[var(--shadow-elevated)]">
          <CardHeader className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy text-white">
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </div>
              <Badge variant="warning" className="gap-1">
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                Offline
              </Badge>
            </div>
            <div>
              <CardTitle>You&apos;re currently offline</CardTitle>
              <CardDescription className="mt-1">
                StudentHub requires an active internet connection to load live
                assignments, lab manuals, marks, and private institutional
                attachments.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-border bg-canvas p-3.5 text-xs leading-relaxed text-muted">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-success"
                aria-hidden="true"
              />
              <p>
                For student and institutional privacy, authenticated academic
                records and private PDFs are{" "}
                <strong className="text-ink">never cached offline</strong> on
                this device.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <OfflineRetryButton />
              <Link
                href="/"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
              >
                Return Home
              </Link>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

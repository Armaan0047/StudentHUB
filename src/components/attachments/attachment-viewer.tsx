"use client";

import * as React from "react";
import {
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Lock,
  RefreshCw,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingState } from "@/components/ui/state-feedback";
import {
  formatFileSize,
  type SafeAttachment,
} from "@/lib/queries/student-helpers";

interface SignedUrlPayload {
  signedUrl: string;
  fileName: string;
  mimeType: string;
  expiresIn: number;
}

export interface AttachmentViewerProps {
  attachment: SafeAttachment | null;
  onClose: () => void;
}

export function AttachmentViewer({
  attachment,
  onClose,
}: AttachmentViewerProps) {
  const [state, setState] = React.useState<
    | { status: "idle" }
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "ready"; data: SignedUrlPayload }
  >({ status: "idle" });

  const closeButtonRef = React.useRef<HTMLButtonElement | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  const attachmentId = attachment?.id ?? null;

  React.useEffect(() => {
    if (!attachmentId) {
      setState({ status: "idle" });
      return;
    }

    const controller = new AbortController();
    let active = true;

    async function fetchSignedUrl() {
      setState({ status: "loading" });
      try {
        const res = await fetch(
          `/api/attachments/${encodeURIComponent(attachmentId!)}/signed-url`,
          {
            method: "GET",
            cache: "no-store",
            credentials: "same-origin",
            signal: controller.signal,
          },
        );

        const body = (await res.json().catch(() => ({}))) as Partial<
          SignedUrlPayload & { error?: string }
        >;

        if (!active) return;

        if (!res.ok || !body.signedUrl) {
          setState({
            status: "error",
            message:
              body.error ??
              "Could not authorize access to this private file. Please try again.",
          });
          return;
        }

        setState({
          status: "ready",
          data: {
            signedUrl: body.signedUrl,
            fileName: body.fileName ?? attachment?.fileName ?? "Attachment",
            mimeType: body.mimeType ?? attachment?.mimeType ?? "application/octet-stream",
            expiresIn: body.expiresIn ?? 60,
          },
        });
      } catch (err) {
        if (!active) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setState({
          status: "error",
          message:
            "Network error while fetching a secure temporary link. Please retry.",
        });
      }
    }

    void fetchSignedUrl();

    return () => {
      active = false;
      controller.abort();
    };
  }, [attachmentId, attachment?.fileName, attachment?.mimeType, attempt]);

  React.useEffect(() => {
    if (!attachment) return;

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [attachment, onClose]);

  if (!attachment) return null;

  const isImage =
    state.status === "ready"
      ? state.data.mimeType.startsWith("image/")
      : attachment.isImage;
  const isPdf =
    state.status === "ready"
      ? state.data.mimeType === "application/pdf"
      : attachment.isPdf;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="attachment-viewer-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-border bg-surface shadow-[var(--shadow-elevated)] sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-soft text-navy">
              {isImage ? (
                <ImageIcon className="h-4.5 w-4.5" aria-hidden="true" />
              ) : (
                <FileText className="h-4.5 w-4.5" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="attachment-viewer-title"
                className="truncate text-sm font-semibold text-ink sm:text-base"
              >
                {attachment.fileName}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                <span>{formatFileSize(attachment.sizeBytes)}</span>
                <span aria-hidden="true">•</span>
                <span className="inline-flex items-center gap-1">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Private PIET material
                </span>
                {state.status === "ready" ? (
                  <Badge variant="info">
                    Expires in {state.data.expiresIn}s
                  </Badge>
                ) : null}
              </div>
            </div>
          </div>

          <Button
            ref={closeButtonRef}
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close attachment viewer"
            className="shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Close</span>
          </Button>
        </div>

        {/* Body */}
        <div className="min-h-[280px] flex-1 overflow-auto bg-canvas p-4 sm:p-6">
          {state.status === "loading" || state.status === "idle" ? (
            <LoadingState
              title="Preparing secure file preview"
              description="Generating a short-lived private link for your @poornima.org session."
              className="min-h-[260px]"
            />
          ) : state.status === "error" ? (
            <ErrorState
              title="Unable to load attachment"
              description={state.message}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAttempt((prev) => prev + 1)}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Retry
                </Button>
              }
            />
          ) : isImage ? (
            <div className="flex flex-col items-center justify-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={state.data.signedUrl}
                alt={state.data.fileName}
                className="max-h-[64dvh] w-auto max-w-full rounded-xl border border-border bg-surface object-contain shadow-xs"
              />
            </div>
          ) : isPdf ? (
            <div className="flex flex-col gap-3">
              <div className="overflow-hidden rounded-xl border border-border bg-surface">
                <iframe
                  title={`PDF preview of ${state.data.fileName}`}
                  src={state.data.signedUrl}
                  className="h-[60dvh] min-h-[340px] w-full"
                />
              </div>
              <p className="text-center text-xs text-muted">
                On some mobile browsers, inline PDF preview may not render. Use
                Open or Download below if needed.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-surface p-6 text-center">
              <p className="text-sm font-medium text-ink">
                Preview is not available for this file format.
              </p>
              <p className="mt-1 text-xs text-muted">
                Use the download button below to open it directly.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-4 py-3 sm:px-6">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setAttempt((prev) => prev + 1)}
            disabled={state.status === "loading"}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh link
          </Button>

          <div className="flex items-center gap-2">
            {state.status === "ready" ? (
              <>
                <a
                  href={state.data.signedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Open in new tab
                </a>
                <a
                  href={state.data.signedUrl}
                  download={state.data.fileName}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-navy bg-navy px-3.5 text-xs font-semibold text-white transition-colors hover:bg-navy-hover"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download
                </a>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

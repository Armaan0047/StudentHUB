"use client";

import * as React from "react";
import {
  Eye,
  FileText,
  Image as ImageIcon,
  Lock,
  Trash2,
  Upload,
} from "lucide-react";
import { AttachmentViewer } from "@/components/attachments/attachment-viewer";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/state-feedback";
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  formatFileSize,
  validateAttachmentFileMeta,
  type CourseworkTargetType,
  type SafeAttachment,
} from "@/lib/queries/teacher-helpers";

export interface AttachmentManagerProps {
  targetType: CourseworkTargetType;
  targetId: string;
  initialAttachments: SafeAttachment[];
  onAttachmentsChange?: (attachments: SafeAttachment[]) => void;
  compact?: boolean;
}

const ACCEPT_ATTR = ALLOWED_ATTACHMENT_MIME_TYPES.join(",");

export function AttachmentManager({
  targetType,
  targetId,
  initialAttachments,
  onAttachmentsChange,
  compact = false,
}: AttachmentManagerProps) {
  const [attachments, setAttachments] =
    React.useState<SafeAttachment[]>(initialAttachments);
  const [isUploading, setIsUploading] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [previewAttachment, setPreviewAttachment] =
    React.useState<SafeAttachment | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    setAttachments(initialAttachments);
  }, [initialAttachments]);

  function updateList(next: SafeAttachment[]) {
    setAttachments(next);
    onAttachmentsChange?.(next);
  }

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset input value so re-selecting the same file works if retried.
    event.target.value = "";
    if (!file) return;

    setError(null);
    setStatusMessage(null);

    const check = validateAttachmentFileMeta({
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
    });
    if (!check.ok) {
      setError(check.error);
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("targetType", targetType);
      formData.append("targetId", targetId);
      formData.append("file", file);

      const response = await fetch("/api/teacher/attachments", {
        method: "POST",
        body: formData,
        credentials: "same-origin",
        cache: "no-store",
      });

      const body = (await response.json().catch(() => ({}))) as {
        attachment?: SafeAttachment;
        error?: string;
      };

      if (!response.ok || !body.attachment) {
        setError(
          body.error ?? "Unable to upload file right now. Please try again.",
        );
        return;
      }

      updateList([body.attachment, ...attachments]);
      setStatusMessage(`Uploaded "${body.attachment.fileName}" privately.`);
    } catch {
      setError("Network error while uploading file. Please retry.");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleDelete(attachment: SafeAttachment) {
    setError(null);
    setStatusMessage(null);
    setDeletingId(attachment.id);

    try {
      const response = await fetch(
        `/api/teacher/attachments/${encodeURIComponent(attachment.id)}`,
        {
          method: "DELETE",
          credentials: "same-origin",
          cache: "no-store",
        },
      );

      const body = (await response.json().catch(() => ({}))) as {
        deletedId?: string;
        error?: string;
      };

      if (!response.ok) {
        setError(body.error ?? "Could not delete attachment. Please retry.");
        return;
      }

      if (previewAttachment?.id === attachment.id) {
        setPreviewAttachment(null);
      }

      updateList(attachments.filter((item) => item.id !== attachment.id));
      setStatusMessage(`Deleted "${attachment.fileName}".`);
    } catch {
      setError("Network error while deleting attachment. Please retry.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
          <Lock className="h-3.5 w-3.5 text-navy" aria-hidden="true" />
          <span>
            Private Materials ({attachments.length}) • PDF, JPEG, PNG, WebP (max
            10 MB)
          </span>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPT_ATTR}
            onChange={handleFileSelect}
            className="sr-only"
            aria-label="Upload private attachment"
            disabled={isUploading}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            isLoading={isUploading}
            loadingLabel="Uploading..."
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Upload PDF / Photo
          </Button>
        </div>
      </div>

      {error ? (
        <ErrorState title="Attachment action failed" description={error} />
      ) : null}

      {statusMessage ? (
        <p
          role="status"
          aria-live="polite"
          className="rounded-lg border border-success/25 bg-success-soft px-3 py-2 text-xs font-medium text-success"
        >
          {statusMessage}
        </p>
      ) : null}

      {attachments.length === 0 ? (
        <p
          className={
            compact
              ? "rounded-xl border border-dashed border-border bg-canvas px-3 py-2.5 text-xs text-muted"
              : "rounded-xl border border-dashed border-border bg-canvas px-4 py-4 text-center text-xs text-muted"
          }
        >
          No private PDFs or reference photos attached yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {attachments.map((att) => (
            <li
              key={att.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-canvas px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy-soft text-navy">
                  {att.isImage ? (
                    <ImageIcon className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink">
                    {att.fileName}
                  </p>
                  <p className="text-[11px] text-muted">
                    {formatFileSize(att.sizeBytes)} •{" "}
                    {att.isPdf ? "PDF Document" : "Image"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setPreviewAttachment(att)}
                  aria-label={`Preview ${att.fileName}`}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Preview
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  isLoading={deletingId === att.id}
                  loadingLabel="Deleting..."
                  onClick={() => handleDelete(att)}
                  aria-label={`Delete ${att.fileName}`}
                  className="text-danger hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <AttachmentViewer
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />
    </div>
  );
}

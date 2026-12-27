"use client";

import * as React from "react";
import {
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  StickyNote,
} from "lucide-react";
import {
  updateStudentTaskProgress,
  type TaskProgressActionResult,
} from "@/app/student/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import {
  MAX_PERSONAL_NOTES_LENGTH,
  type CourseworkTargetType,
  type StudentTaskProgressSummary,
} from "@/lib/queries/student-helpers";
import type { ProgressStatus } from "@/lib/supabase/database.types";

export interface TaskProgressControlProps {
  targetType: CourseworkTargetType;
  targetId: string;
  initialProgress: StudentTaskProgressSummary;
  onUpdated?: (updated: StudentTaskProgressSummary) => void;
  /** Optional injection point for testing */
  submitAction?: (input: {
    targetType: CourseworkTargetType;
    targetId: string;
    status: ProgressStatus;
    personalNotes?: string | null;
  }) => Promise<TaskProgressActionResult>;
}

const STATUS_OPTIONS: Array<{
  value: ProgressStatus;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { value: "not_started", label: "Not Started", icon: Circle },
  { value: "in_progress", label: "In Progress", icon: Clock },
  { value: "completed", label: "Completed", icon: CheckCircle2 },
];

export function TaskProgressControl({
  targetType,
  targetId,
  initialProgress,
  onUpdated,
  submitAction = updateStudentTaskProgress,
}: TaskProgressControlProps) {
  const [status, setStatus] = React.useState<ProgressStatus>(
    initialProgress.status,
  );
  const [notes, setNotes] = React.useState<string>(
    initialProgress.personalNotes ?? "",
  );
  const [savedNotes, setSavedNotes] = React.useState<string>(
    initialProgress.personalNotes ?? "",
  );
  const [showNotes, setShowNotes] = React.useState<boolean>(
    Boolean(initialProgress.personalNotes),
  );
  const [isPending, setIsPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [savedMessage, setSavedMessage] = React.useState<string | null>(null);

  const notesDirty = notes.trim() !== savedNotes.trim();

  async function persist(nextStatus: ProgressStatus, nextNotes: string) {
    setError(null);
    setSavedMessage(null);
    setIsPending(true);

    const previousStatus = status;
    setStatus(nextStatus);

    try {
      const result = await submitAction({
        targetType,
        targetId,
        status: nextStatus,
        personalNotes: nextNotes.trim() || null,
      });

      if (!result.ok || !result.data) {
        setStatus(previousStatus);
        setError(result.error ?? "Could not save your progress.");
        return;
      }

      setStatus(result.data.status);
      const persistedNotes = result.data.personalNotes ?? "";
      setNotes(persistedNotes);
      setSavedNotes(persistedNotes);
      setSavedMessage("Saved");
      onUpdated?.(result.data);
    } catch {
      setStatus(previousStatus);
      setError("Network error while saving progress. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-canvas/70 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-muted uppercase">
          My Personal Checklist
        </span>
        <div className="flex items-center gap-2">
          {isPending ? (
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              Saving...
            </span>
          ) : savedMessage ? (
            <span
              role="status"
              aria-live="polite"
              className="text-xs font-medium text-success"
            >
              {savedMessage}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setShowNotes((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-navy transition-colors hover:bg-navy-soft cursor-pointer"
          >
            <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
            {showNotes ? "Hide notes" : savedNotes ? "Edit notes" : "Add notes"}
          </button>
        </div>
      </div>

      {/* Status buttons */}
      <div
        role="group"
        aria-label="Personal completion status"
        className="mt-2.5 grid grid-cols-3 gap-1.5"
      >
        {STATUS_OPTIONS.map((option) => {
          const Icon = option.icon;
          const isSelected = status === option.value;
          return (
            <button
              key={option.value}
              type="button"
              disabled={isPending}
              aria-pressed={isSelected}
              onClick={() => {
                if (option.value !== status) {
                  void persist(option.value, notes);
                }
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60",
                isSelected
                  ? option.value === "completed"
                    ? "border-success bg-success-soft text-success"
                    : option.value === "in_progress"
                      ? "border-info bg-info-soft text-info"
                      : "border-navy bg-navy text-white"
                  : "border-border bg-surface text-muted hover:bg-surface-subtle hover:text-ink",
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{option.label}</span>
            </button>
          );
        })}
      </div>

      {/* Optional personal notes */}
      {showNotes ? (
        <div className="mt-3 space-y-2">
          <label
            htmlFor={`notes-${targetType}-${targetId}`}
            className="block text-xs font-medium text-muted"
          >
            Personal study notes (private to you)
          </label>
          <textarea
            id={`notes-${targetType}-${targetId}`}
            rows={2}
            maxLength={MAX_PERSONAL_NOTES_LENGTH}
            value={notes}
            disabled={isPending}
            onChange={(event) => {
              setNotes(event.target.value);
              if (savedMessage) setSavedMessage(null);
            }}
            placeholder="Track your rough work, page numbers, or doubts to ask in lab..."
            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-ink placeholder:text-muted/70 focus:border-navy focus:outline-none"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted">
              {notes.length}/{MAX_PERSONAL_NOTES_LENGTH}
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={isPending || !notesDirty}
              onClick={() => void persist(status, notes)}
            >
              Save notes
            </Button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-2 text-xs font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

"use client";

import * as React from "react";
import {
  CalendarClock,
  FileText,
  Filter,
  Image as ImageIcon,
  Paperclip,
} from "lucide-react";
import { AttachmentViewer } from "@/components/attachments/attachment-viewer";
import {
  DeadlineBadge,
} from "@/components/student/status-badges";
import { SubmissionReadonlyPanel } from "@/components/student/submission-readonly-panel";
import { TaskProgressControl } from "@/components/student/task-progress-control";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/state-feedback";
import {
  categorizeDeadline,
  formatFileSize,
  type SafeAttachment,
  type StudentAssignmentItem,
  type StudentTaskProgressSummary,
  type SubjectSummary,
} from "@/lib/queries/student-helpers";
import type {
  ProgressStatus,
  SubmissionStatus,
} from "@/lib/supabase/database.types";

export interface AssignmentsBoardProps {
  assignments: StudentAssignmentItem[];
  subjects: SubjectSummary[];
  initialSubjectId?: string;
}

export function AssignmentsBoard({
  assignments: initialAssignments,
  subjects,
  initialSubjectId = "all",
}: AssignmentsBoardProps) {
  const [items, setItems] =
    React.useState<StudentAssignmentItem[]>(initialAssignments);
  const [subjectFilter, setSubjectFilter] = React.useState<string>(
    initialSubjectId || "all",
  );
  const [progressFilter, setProgressFilter] = React.useState<
    ProgressStatus | "all"
  >("all");
  const [submissionFilter, setSubmissionFilter] = React.useState<
    SubmissionStatus | "all"
  >("all");
  const [activeAttachment, setActiveAttachment] =
    React.useState<SafeAttachment | null>(null);

  // Only list subjects that are theory/both or have assignments
  const assignmentSubjectIds = React.useMemo(
    () => new Set(items.map((a) => a.subjectId)),
    [items],
  );
  const filterSubjects = React.useMemo(
    () =>
      subjects.filter(
        (s) =>
          s.subjectType !== "lab" || assignmentSubjectIds.has(s.id),
      ),
    [subjects, assignmentSubjectIds],
  );

  const filtered = React.useMemo(() => {
    return items.filter((item) => {
      if (subjectFilter !== "all" && item.subjectId !== subjectFilter) {
        return false;
      }
      if (
        progressFilter !== "all" &&
        item.progress.status !== progressFilter
      ) {
        return false;
      }
      if (
        submissionFilter !== "all" &&
        (item.submission?.status ?? "pending") !== submissionFilter
      ) {
        return false;
      }
      return true;
    });
  }, [items, subjectFilter, progressFilter, submissionFilter]);

  const hasActiveFilters =
    subjectFilter !== "all" ||
    progressFilter !== "all" ||
    submissionFilter !== "all";

  function handleProgressUpdated(
    assignmentId: string,
    updated: StudentTaskProgressSummary,
  ) {
    setItems((prev) =>
      prev.map((item) =>
        item.id === assignmentId ? { ...item, progress: updated } : item,
      ),
    );
  }

  return (
    <div className="space-y-5">
      {/* Filter bar */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="grid flex-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="assignment-subject-filter"
                  className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted"
                >
                  <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                  Subject
                </label>
                <select
                  id="assignment-subject-filter"
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-navy focus:outline-none"
                >
                  <option value="all">All subjects ({items.length})</option>
                  {filterSubjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.code} — {subject.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="assignment-progress-filter"
                  className="mb-1 block text-xs font-semibold text-muted"
                >
                  My Checklist Status
                </label>
                <select
                  id="assignment-progress-filter"
                  value={progressFilter}
                  onChange={(e) =>
                    setProgressFilter(
                      e.target.value as ProgressStatus | "all",
                    )
                  }
                  className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-navy focus:outline-none"
                >
                  <option value="all">All statuses</option>
                  <option value="not_started">Not Started</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="assignment-submission-filter"
                  className="mb-1 block text-xs font-semibold text-muted"
                >
                  Faculty Verification
                </label>
                <select
                  id="assignment-submission-filter"
                  value={submissionFilter}
                  onChange={(e) =>
                    setSubmissionFilter(
                      e.target.value as SubmissionStatus | "all",
                    )
                  }
                  className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-navy focus:outline-none"
                >
                  <option value="all">All verification states</option>
                  <option value="pending">Pending Review</option>
                  <option value="submitted">Submitted</option>
                  <option value="verified">Verified</option>
                  <option value="needs_revision">Needs Revision</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            </div>

            {hasActiveFilters ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSubjectFilter("all");
                  setProgressFilter("all");
                  setSubmissionFilter("all");
                }}
              >
                Reset filters
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {items.length === 0 ? (
        <EmptyState
          title="No assignments published yet"
          description="Published assignments for your section will appear here as soon as your subject faculty post them."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No assignments match your filters"
          description="Try selecting a different subject or clearing your status filters to view all published assignments."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSubjectFilter("all");
                setProgressFilter("all");
                setSubmissionFilter("all");
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((assignment) => {
            const deadline = categorizeDeadline(assignment.dueAt);

            return (
              <Card key={assignment.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="default" className="font-mono">
                        {assignment.subjectCode}
                      </Badge>
                      <span className="text-xs font-medium text-muted">
                        {assignment.subjectName}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {assignment.maxMarks !== null ? (
                        <Badge variant="outline" className="font-mono">
                          Max {assignment.maxMarks} marks
                        </Badge>
                      ) : null}
                      <DeadlineBadge
                        category={deadline.category}
                        label={deadline.label}
                      />
                    </div>
                  </div>

                  <CardTitle className="mt-1 text-lg">
                    {assignment.title}
                  </CardTitle>

                  {deadline.formattedDate ? (
                    <div className="flex items-center gap-1.5 text-xs text-muted">
                      <CalendarClock
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span>
                        Due {deadline.formattedDate} ({deadline.relativeText})
                      </span>
                    </div>
                  ) : null}

                  {assignment.description ? (
                    <CardDescription className="mt-1">
                      {assignment.description}
                    </CardDescription>
                  ) : null}
                </CardHeader>

                <CardContent className="space-y-4">
                  {assignment.instructions ? (
                    <div className="rounded-xl border border-border/80 bg-canvas/50 p-3.5">
                      <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                        Submission Instructions
                      </h3>
                      <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink">
                        {assignment.instructions}
                      </p>
                    </div>
                  ) : null}

                  {/* Private attachments */}
                  {assignment.attachments.length > 0 ? (
                    <div className="space-y-2">
                      <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted uppercase">
                        <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                        Private Reference Materials ({assignment.attachments.length})
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {assignment.attachments.map((att) => (
                          <button
                            key={att.id}
                            type="button"
                            onClick={() => setActiveAttachment(att)}
                            className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:border-navy/40 hover:bg-navy-soft/40 cursor-pointer"
                          >
                            {att.isImage ? (
                              <ImageIcon
                                className="h-4 w-4 shrink-0 text-terracotta"
                                aria-hidden="true"
                              />
                            ) : (
                              <FileText
                                className="h-4 w-4 shrink-0 text-navy"
                                aria-hidden="true"
                              />
                            )}
                            <span className="max-w-[200px] truncate">
                              {att.fileName}
                            </span>
                            <span className="text-[11px] text-muted">
                              ({formatFileSize(att.sizeBytes)})
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {/* Personal progress + Read-only faculty verification */}
                  <div className="grid gap-3 lg:grid-cols-2">
                    <TaskProgressControl
                      targetType="assignment"
                      targetId={assignment.id}
                      initialProgress={assignment.progress}
                      onUpdated={(updated) =>
                        handleProgressUpdated(assignment.id, updated)
                      }
                    />
                    <SubmissionReadonlyPanel
                      submission={assignment.submission}
                      maxMarks={assignment.maxMarks}
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <AttachmentViewer
        attachment={activeAttachment}
        onClose={() => setActiveAttachment(null)}
      />
    </div>
  );
}

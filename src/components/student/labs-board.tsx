"use client";

import * as React from "react";
import {
  CalendarClock,
  FileText,
  Filter,
  FlaskConical,
  Image as ImageIcon,
  Paperclip,
} from "lucide-react";
import { AttachmentViewer } from "@/components/attachments/attachment-viewer";
import { DeadlineBadge } from "@/components/student/status-badges";
import { SubmissionReadonlyPanel } from "@/components/student/submission-readonly-panel";
import { TaskProgressControl } from "@/components/student/task-progress-control";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/state-feedback";
import {
  categorizeDeadline,
  formatFileSize,
  type SafeAttachment,
  type StudentLabExperimentItem,
  type StudentTaskProgressSummary,
  type SubjectSummary,
} from "@/lib/queries/student-helpers";
import type {
  ProgressStatus,
  SubmissionStatus,
} from "@/lib/supabase/database.types";

export interface LabsBoardProps {
  labs: StudentLabExperimentItem[];
  subjects: SubjectSummary[];
  initialSubjectId?: string;
}

export function LabsBoard({
  labs: initialLabs,
  subjects,
  initialSubjectId = "all",
}: LabsBoardProps) {
  const [items, setItems] =
    React.useState<StudentLabExperimentItem[]>(initialLabs);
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

  const labSubjectIds = React.useMemo(
    () => new Set(items.map((l) => l.subjectId)),
    [items],
  );
  const labSubjects = React.useMemo(
    () =>
      subjects.filter(
        (s) => s.subjectType !== "theory" || labSubjectIds.has(s.id),
      ),
    [subjects, labSubjectIds],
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

  // Group filtered experiments by lab subject
  const groupedBySubject = React.useMemo(() => {
    const groups = new Map<
      string,
      { subjectCode: string; subjectName: string; experiments: StudentLabExperimentItem[] }
    >();
    for (const lab of filtered) {
      const existing = groups.get(lab.subjectId);
      if (existing) {
        existing.experiments.push(lab);
      } else {
        groups.set(lab.subjectId, {
          subjectCode: lab.subjectCode,
          subjectName: lab.subjectName,
          experiments: [lab],
        });
      }
    }
    return Array.from(groups.entries()).map(([subjectId, group]) => ({
      subjectId,
      ...group,
    }));
  }, [filtered]);

  const hasActiveFilters =
    subjectFilter !== "all" ||
    progressFilter !== "all" ||
    submissionFilter !== "all";

  function handleProgressUpdated(
    labId: string,
    updated: StudentTaskProgressSummary,
  ) {
    setItems((prev) =>
      prev.map((item) =>
        item.id === labId ? { ...item, progress: updated } : item,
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
                  htmlFor="lab-subject-filter"
                  className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted"
                >
                  <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                  Laboratory Subject
                </label>
                <select
                  id="lab-subject-filter"
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-navy focus:outline-none"
                >
                  <option value="all">All lab subjects ({items.length})</option>
                  {labSubjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.code} — {subject.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="lab-progress-filter"
                  className="mb-1 block text-xs font-semibold text-muted"
                >
                  My Checklist Status
                </label>
                <select
                  id="lab-progress-filter"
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
                  htmlFor="lab-submission-filter"
                  className="mb-1 block text-xs font-semibold text-muted"
                >
                  Faculty Verification
                </label>
                <select
                  id="lab-submission-filter"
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

      {/* Lab groups */}
      {items.length === 0 ? (
        <EmptyState
          title="No lab experiments published yet"
          description="Experiment manuals and lab instructions for your section will appear here once published by your lab faculty."
        />
      ) : groupedBySubject.length === 0 ? (
        <EmptyState
          title="No lab experiments match your filters"
          description="Try choosing another laboratory subject or clearing your status filters."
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
        <div className="space-y-6">
          {groupedBySubject.map((group) => (
            <section
              key={group.subjectId}
              aria-labelledby={`lab-group-${group.subjectId}`}
              className="space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-terracotta-soft text-terracotta">
                    <FlaskConical className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2
                      id={`lab-group-${group.subjectId}`}
                      className="text-base font-semibold text-ink"
                    >
                      {group.subjectName}
                    </h2>
                    <p className="font-mono text-xs text-muted">
                      {group.subjectCode} • {group.experiments.length}{" "}
                      {group.experiments.length === 1
                        ? "experiment"
                        : "experiments"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {group.experiments.map((lab) => {
                  const deadline = categorizeDeadline(lab.dueAt);

                  return (
                    <Card key={lab.id}>
                      <CardHeader className="pb-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="accent" className="font-mono">
                              Exp {lab.experimentNumber}
                            </Badge>
                            {lab.maxMarks !== null ? (
                              <Badge variant="outline" className="font-mono">
                                Max {lab.maxMarks} marks
                              </Badge>
                            ) : null}
                          </div>
                          <DeadlineBadge
                            category={deadline.category}
                            label={deadline.label}
                          />
                        </div>

                        <CardTitle className="mt-1 text-lg">
                          {lab.title}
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
                      </CardHeader>

                      <CardContent className="space-y-4">
                        {lab.aim ? (
                          <div className="rounded-xl border border-border/80 bg-canvas/50 p-3.5">
                            <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                              Aim
                            </h3>
                            <p className="mt-1 text-sm leading-relaxed text-ink">
                              {lab.aim}
                            </p>
                          </div>
                        ) : null}

                        {lab.instructions ? (
                          <div className="rounded-xl border border-border/80 bg-canvas/50 p-3.5">
                            <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                              Procedure &amp; Lab File Instructions
                            </h3>
                            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink">
                              {lab.instructions}
                            </p>
                          </div>
                        ) : null}

                        {/* Lab manual / private attachments */}
                        {lab.attachments.length > 0 ? (
                          <div className="space-y-2">
                            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted uppercase">
                              <Paperclip
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Lab Manuals &amp; Reference Files ({lab.attachments.length})
                            </h3>
                            <div className="flex flex-wrap gap-2">
                              {lab.attachments.map((att) => (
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

                        <div className="grid gap-3 lg:grid-cols-2">
                          <TaskProgressControl
                            targetType="lab_experiment"
                            targetId={lab.id}
                            initialProgress={lab.progress}
                            onUpdated={(updated) =>
                              handleProgressUpdated(lab.id, updated)
                            }
                          />
                          <SubmissionReadonlyPanel
                            submission={lab.submission}
                            maxMarks={lab.maxMarks}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <AttachmentViewer
        attachment={activeAttachment}
        onClose={() => setActiveAttachment(null)}
      />
    </div>
  );
}

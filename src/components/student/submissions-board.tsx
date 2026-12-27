"use client";

import * as React from "react";
import {
  ClipboardList,
  Filter,
  FlaskConical,
  ShieldCheck,
} from "lucide-react";
import {
  ProgressStatusBadge,
  SubmissionStatusBadge,
} from "@/components/student/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/state-feedback";
import {
  formatDateShort,
  type ConsolidatedSubmissionItem,
  type CourseworkTargetType,
  type SubjectSummary,
} from "@/lib/queries/student-helpers";
import type { SubmissionStatus } from "@/lib/supabase/database.types";

export interface SubmissionsBoardProps {
  submissions: ConsolidatedSubmissionItem[];
  subjects: SubjectSummary[];
}

export function SubmissionsBoard({
  submissions,
  subjects,
}: SubmissionsBoardProps) {
  const [typeFilter, setTypeFilter] = React.useState<
    CourseworkTargetType | "all"
  >("all");
  const [subjectFilter, setSubjectFilter] = React.useState<string>("all");
  const [statusFilter, setStatusFilter] = React.useState<
    SubmissionStatus | "all"
  >("all");

  const filtered = React.useMemo(() => {
    return submissions.filter((item) => {
      if (typeFilter !== "all" && item.targetType !== typeFilter) return false;
      if (subjectFilter !== "all" && item.subjectId !== subjectFilter) {
        return false;
      }
      if (statusFilter !== "all" && item.submissionStatus !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [submissions, typeFilter, subjectFilter, statusFilter]);

  const stats = React.useMemo(() => {
    let verified = 0;
    let needsAttention = 0;
    let pendingOrSubmitted = 0;
    let gradedCount = 0;
    let earnedMarks = 0;
    let possibleMarks = 0;

    for (const item of submissions) {
      if (item.submissionStatus === "verified") {
        verified += 1;
      } else if (
        item.submissionStatus === "needs_revision" ||
        item.submissionStatus === "rejected"
      ) {
        needsAttention += 1;
      } else {
        pendingOrSubmitted += 1;
      }

      if (item.marks !== null) {
        gradedCount += 1;
        earnedMarks += item.marks;
        if (item.maxMarks !== null) {
          possibleMarks += item.maxMarks;
        }
      }
    }

    return {
      verified,
      needsAttention,
      pendingOrSubmitted,
      gradedCount,
      earnedMarks,
      possibleMarks,
    };
  }, [submissions]);

  const hasActiveFilters =
    typeFilter !== "all" || subjectFilter !== "all" || statusFilter !== "all";

  return (
    <div className="space-y-5">
      {/* Read-only academic integrity notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-navy/15 bg-navy-soft/60 p-4">
        <ShieldCheck
          className="mt-0.5 h-5 w-5 shrink-0 text-navy"
          aria-hidden="true"
        />
        <div className="text-xs leading-relaxed text-ink">
          <p className="font-semibold text-navy">
            Official Faculty-Verified Record (Read-Only)
          </p>
          <p className="mt-0.5 text-muted">
            Verification statuses, marks, and faculty remarks are updated
            exclusively by your assigned PIET subject faculty and cannot be
            modified by students.
          </p>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted">Verified</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-success">
              {stats.verified}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted">Pending / Submitted</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-ink">
              {stats.pendingOrSubmitted}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted">Needs Revision</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-warning">
              {stats.needsAttention}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted">Graded Marks</p>
            <p className="mt-1 font-mono text-xl font-semibold text-navy">
              {stats.gradedCount > 0
                ? `${stats.earnedMarks}${stats.possibleMarks > 0 ? ` / ${stats.possibleMarks}` : ""}`
                : "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="grid flex-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="submission-type-filter"
                  className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted"
                >
                  <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                  Coursework Type
                </label>
                <select
                  id="submission-type-filter"
                  value={typeFilter}
                  onChange={(e) =>
                    setTypeFilter(
                      e.target.value as CourseworkTargetType | "all",
                    )
                  }
                  className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-navy focus:outline-none"
                >
                  <option value="all">All coursework ({submissions.length})</option>
                  <option value="assignment">Assignments</option>
                  <option value="lab_experiment">Lab Experiments</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="submission-subject-filter"
                  className="mb-1 block text-xs font-semibold text-muted"
                >
                  Subject
                </label>
                <select
                  id="submission-subject-filter"
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-navy focus:outline-none"
                >
                  <option value="all">All subjects</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.code} — {subject.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="submission-status-filter"
                  className="mb-1 block text-xs font-semibold text-muted"
                >
                  Verification Status
                </label>
                <select
                  id="submission-status-filter"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as SubmissionStatus | "all")
                  }
                  className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-navy focus:outline-none"
                >
                  <option value="all">All statuses</option>
                  <option value="verified">Verified</option>
                  <option value="submitted">Submitted</option>
                  <option value="pending">Pending Review</option>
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
                  setTypeFilter("all");
                  setSubjectFilter("all");
                  setStatusFilter("all");
                }}
              >
                Reset filters
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Consolidated records */}
      {submissions.length === 0 ? (
        <EmptyState
          title="No submission records yet"
          description="Once assignments or lab experiments are published for your section, their verification status and marks will be tracked here."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No submissions match your filters"
          description="Clear or adjust your filters to view your coursework verification records."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setTypeFilter("all");
                setSubjectFilter("all");
                setStatusFilter("all");
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const verifiedDate = formatDateShort(item.verifiedAt);
            const isLab = item.targetType === "lab_experiment";

            return (
              <Card key={item.id}>
                <CardContent className="p-4 sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={isLab ? "accent" : "default"}
                          className="font-mono"
                        >
                          {isLab ? (
                            <FlaskConical
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                          ) : (
                            <ClipboardList
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                          )}
                          {isLab
                            ? `Lab Exp ${item.experimentNumber ?? ""}`.trim()
                            : "Assignment"}
                        </Badge>
                        <span className="font-mono text-xs font-semibold text-muted">
                          {item.subjectCode}
                        </span>
                        <span className="text-xs text-muted">
                          {item.subjectName}
                        </span>
                      </div>

                      <h3 className="text-sm font-semibold text-ink sm:text-base">
                        {item.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                        <span>
                          Personal checklist:{" "}
                          <ProgressStatusBadge status={item.progressStatus} />
                        </span>
                        {verifiedDate ? (
                          <span>Verified on {verifiedDate}</span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-row items-center justify-between gap-3 border-t border-border pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                      <SubmissionStatusBadge status={item.submissionStatus} />
                      <div className="text-right">
                        {item.marks !== null ? (
                          <p className="font-mono text-sm font-semibold text-ink">
                            {item.marks}
                            {item.maxMarks !== null ? ` / ${item.maxMarks}` : ""}{" "}
                            <span className="font-sans text-xs font-normal text-muted">
                              marks
                            </span>
                          </p>
                        ) : (
                          <p className="text-xs text-muted">Not graded</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {item.facultyRemarks ? (
                    <div className="mt-3 rounded-xl border border-border/80 bg-canvas/60 px-3.5 py-2.5 text-xs leading-relaxed text-ink">
                      <span className="font-semibold text-muted">
                        Faculty remarks:{" "}
                      </span>
                      {item.facultyRemarks}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CheckSquare,
  Download,
  Save,
  Search,
  Users,
} from "lucide-react";
import {
  bulkVerifySubmissions,
  verifyStudentSubmission,
} from "@/app/teacher/actions";
import {
  ProgressStatusBadge,
  SubmissionStatusBadge,
} from "@/components/student/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  EmptyState,
  ErrorState,
  SuccessState,
} from "@/components/ui/state-feedback";
import {
  formatDateTimeShort,
  VALID_SUBMISSION_STATUSES,
  validateMarksValue,
  type CourseworkTargetType,
  type RosterStudentRow,
  type TeacherAssignmentItem,
  type TeacherLabExperimentItem,
  type TeacherSubjectGroup,
} from "@/lib/queries/teacher-helpers";
import type {
  TeacherProgressSummary,
  TeacherVerificationTargetMeta,
} from "@/lib/queries/teacher";
import type { SubmissionStatus } from "@/lib/supabase/database.types";

export interface SubmissionsVerifierProps {
  subjectGroups: TeacherSubjectGroup[];
  assignments: TeacherAssignmentItem[];
  labs: TeacherLabExperimentItem[];
  selectedTarget: TeacherVerificationTargetMeta | null;
  initialRoster: RosterStudentRow[];
  progressSummary?: TeacherProgressSummary | null;
  rosterError: string | null;
}

interface RowDraft {
  status: SubmissionStatus;
  marksInput: string;
  remarksInput: string;
  dirty: boolean;
  saving: boolean;
  error: string | null;
  savedAt: string | null;
}

interface CourseworkOption {
  id: string;
  targetType: CourseworkTargetType;
  subjectId: string;
  sectionId: string;
  label: string;
}

const STATUS_LABELS: Record<SubmissionStatus, string> = {
  pending: "Pending Review",
  submitted: "Submitted",
  verified: "Verified",
  needs_revision: "Needs Revision",
  rejected: "Rejected",
};

function buildInitialDrafts(
  roster: RosterStudentRow[],
): Record<string, RowDraft> {
  const map: Record<string, RowDraft> = {};
  for (const row of roster) {
    map[row.studentId] = {
      status: row.submission.status,
      marksInput:
        row.submission.marks !== null ? String(row.submission.marks) : "",
      remarksInput: row.submission.facultyRemarks ?? "",
      dirty: false,
      saving: false,
      error: null,
      savedAt: row.submission.verifiedAt ?? row.submission.updatedAt,
    };
  }
  return map;
}

export function SubmissionsVerifier({
  subjectGroups,
  assignments,
  labs,
  selectedTarget,
  initialRoster,
  progressSummary,
  rosterError,
}: SubmissionsVerifierProps) {
  const router = useRouter();

  const courseworkOptions = React.useMemo<CourseworkOption[]>(() => {
    const items: CourseworkOption[] = [];
    for (const a of assignments) {
      items.push({
        id: a.id,
        targetType: "assignment",
        subjectId: a.subjectId,
        sectionId: a.sectionId,
        label: `Assignment: ${a.title}`,
      });
    }
    for (const l of labs) {
      items.push({
        id: l.id,
        targetType: "lab_experiment",
        subjectId: l.subjectId,
        sectionId: l.sectionId,
        label: `Lab Exp ${l.experimentNumber}: ${l.title}`,
      });
    }
    return items;
  }, [assignments, labs]);

  const [selectedSubjectId, setSelectedSubjectId] = React.useState<string>(
    selectedTarget?.subjectId ?? subjectGroups[0]?.subject.id ?? "",
  );
  const [selectedSectionId, setSelectedSectionId] = React.useState<string>(
    selectedTarget?.sectionId ?? subjectGroups[0]?.sections[0]?.id ?? "",
  );

  const [roster, setRoster] = React.useState<RosterStudentRow[]>(initialRoster);
  const [drafts, setDrafts] = React.useState<Record<string, RowDraft>>(() =>
    buildInitialDrafts(initialRoster),
  );
  const [selectedStudentIds, setSelectedStudentIds] = React.useState<
    Set<string>
  >(new Set());
  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | SubmissionStatus
  >("all");

  // Bulk bar state
  const [bulkStatus, setBulkStatus] =
    React.useState<SubmissionStatus>("verified");
  const [bulkMarksInput, setBulkMarksInput] = React.useState("");
  const [bulkRemarksInput, setBulkRemarksInput] = React.useState("");
  const [isBulkSaving, setIsBulkSaving] = React.useState(false);
  const [isExportingCsv, setIsExportingCsv] = React.useState(false);
  const [banner, setBanner] = React.useState<{
    type: "success" | "error";
    title: string;
    message: string;
  } | null>(null);

  React.useEffect(() => {
    setRoster(initialRoster);
    setDrafts(buildInitialDrafts(initialRoster));
    setSelectedStudentIds(new Set());
    setBanner(null);
  }, [initialRoster, selectedTarget?.id]);

  React.useEffect(() => {
    if (selectedTarget) {
      setSelectedSubjectId(selectedTarget.subjectId);
      setSelectedSectionId(selectedTarget.sectionId);
    }
  }, [selectedTarget]);

  const currentSubjectGroup = React.useMemo(
    () =>
      subjectGroups.find((g) => g.subject.id === selectedSubjectId) ??
      subjectGroups[0] ??
      null,
    [subjectGroups, selectedSubjectId],
  );

  const availableCoursework = React.useMemo(() => {
    return courseworkOptions.filter(
      (opt) =>
        opt.subjectId === selectedSubjectId &&
        opt.sectionId === selectedSectionId,
    );
  }, [courseworkOptions, selectedSubjectId, selectedSectionId]);

  const filteredRoster = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roster.filter((student) => {
      const draft = drafts[student.studentId];
      const effectiveStatus = draft?.status ?? student.submission.status;
      if (statusFilter !== "all" && effectiveStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        student.fullName.toLowerCase().includes(q) ||
        (student.rollNumber?.toLowerCase().includes(q) ?? false) ||
        student.email.toLowerCase().includes(q)
      );
    });
  }, [roster, drafts, searchQuery, statusFilter]);

  const summaryCounts = React.useMemo(() => {
    let verified = 0;
    let pendingOrSubmitted = 0;
    let needsAction = 0;
    for (const student of roster) {
      const st = student.submission.status;
      if (st === "verified") verified += 1;
      else if (st === "needs_revision" || st === "rejected") needsAction += 1;
      else pendingOrSubmitted += 1;
    }
    return {
      total: roster.length,
      verified,
      pendingOrSubmitted,
      needsAction,
    };
  }, [roster]);

  function navigateToTarget(targetType: CourseworkTargetType, targetId: string) {
    router.push(
      `/teacher/submissions?type=${encodeURIComponent(targetType)}&id=${encodeURIComponent(targetId)}`,
    );
  }

  function handleSubjectSelect(nextSubjectId: string) {
    setSelectedSubjectId(nextSubjectId);
    const group = subjectGroups.find((g) => g.subject.id === nextSubjectId);
    const nextSectionId = group?.sections[0]?.id ?? "";
    setSelectedSectionId(nextSectionId);

    const firstCoursework = courseworkOptions.find(
      (opt) =>
        opt.subjectId === nextSubjectId && opt.sectionId === nextSectionId,
    );
    if (firstCoursework) {
      navigateToTarget(firstCoursework.targetType, firstCoursework.id);
    }
  }

  function handleSectionSelect(nextSectionId: string) {
    setSelectedSectionId(nextSectionId);
    const firstCoursework = courseworkOptions.find(
      (opt) =>
        opt.subjectId === selectedSubjectId && opt.sectionId === nextSectionId,
    );
    if (firstCoursework) {
      navigateToTarget(firstCoursework.targetType, firstCoursework.id);
    }
  }

  function handleCourseworkSelect(compositeKey: string) {
    const [targetType, targetId] = compositeKey.split(":");
    if (
      (targetType === "assignment" || targetType === "lab_experiment") &&
      targetId
    ) {
      navigateToTarget(targetType, targetId);
    }
  }

  function updateDraft(
    studentId: string,
    patch: Partial<Pick<RowDraft, "status" | "marksInput" | "remarksInput">>,
  ) {
    setDrafts((prev) => {
      const current = prev[studentId];
      if (!current) return prev;
      return {
        ...prev,
        [studentId]: {
          ...current,
          ...patch,
          dirty: true,
          error: null,
        },
      };
    });
  }

  function toggleStudentSelected(studentId: string) {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  }

  function selectAllVisible() {
    setSelectedStudentIds(new Set(filteredRoster.map((s) => s.studentId)));
  }

  function selectUnverifiedVisible() {
    setSelectedStudentIds(
      new Set(
        filteredRoster
          .filter((s) => s.submission.status !== "verified")
          .map((s) => s.studentId),
      ),
    );
  }

  function clearSelection() {
    setSelectedStudentIds(new Set());
  }

  async function handleExportCsv() {
    if (!selectedTarget) return;
    setBanner(null);
    setIsExportingCsv(true);

    try {
      const exportUrl = `/api/teacher/submissions/export?targetType=${encodeURIComponent(selectedTarget.targetType)}&targetId=${encodeURIComponent(selectedTarget.id)}`;
      const response = await fetch(exportUrl, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      if (!response.ok) {
        let errorMessage = "Unable to export verified marks CSV right now.";
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload?.error) errorMessage = payload.error;
        } catch {
          // Ignore non-JSON error body
        }
        setBanner({
          type: "error",
          title: "CSV export failed",
          message: errorMessage,
        });
        return;
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const filenameMatch = /filename="([^"]+)"/.exec(disposition);
      const filename =
        filenameMatch?.[1] ??
        `studenthub-${selectedTarget.subjectCode.toLowerCase()}-marks.csv`;

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);

      setBanner({
        type: "success",
        title: "CSV exported",
        message: `Downloaded verified marks sheet (${filename}).`,
      });
    } catch {
      setBanner({
        type: "error",
        title: "CSV export failed",
        message: "Network error while downloading the CSV file.",
      });
    } finally {
      setIsExportingCsv(false);
    }
  }

  async function handleSaveRow(studentId: string) {
    if (!selectedTarget) return;
    const draft = drafts[studentId];
    if (!draft) return;

    const marksCheck = validateMarksValue(
      draft.marksInput.trim() === "" ? null : Number(draft.marksInput),
      selectedTarget.maxMarks,
    );
    if (!marksCheck.ok) {
      setDrafts((prev) => ({
        ...prev,
        [studentId]: { ...draft, error: marksCheck.error },
      }));
      return;
    }

    setBanner(null);
    setDrafts((prev) => ({
      ...prev,
      [studentId]: { ...draft, saving: true, error: null },
    }));

    const result = await verifyStudentSubmission({
      targetType: selectedTarget.targetType,
      targetId: selectedTarget.id,
      studentId,
      status: draft.status,
      marks: marksCheck.value,
      facultyRemarks: draft.remarksInput.trim() || null,
    });

    if (!result.ok || !result.data) {
      setDrafts((prev) => ({
        ...prev,
        [studentId]: {
          ...draft,
          saving: false,
          error: result.error ?? "Failed to save verification.",
        },
      }));
      return;
    }

    const updatedSub = result.data;
    setRoster((prev) =>
      prev.map((row) =>
        row.studentId === studentId ? { ...row, submission: updatedSub } : row,
      ),
    );
    setDrafts((prev) => ({
      ...prev,
      [studentId]: {
        status: updatedSub.status,
        marksInput: updatedSub.marks !== null ? String(updatedSub.marks) : "",
        remarksInput: updatedSub.facultyRemarks ?? "",
        dirty: false,
        saving: false,
        error: null,
        savedAt: updatedSub.verifiedAt ?? updatedSub.updatedAt,
      },
    }));
  }

  async function handleBulkApply(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedTarget || selectedStudentIds.size === 0) return;

    setBanner(null);

    const hasBulkMarks = bulkMarksInput.trim() !== "";
    let marksValue: number | undefined = undefined;
    if (hasBulkMarks) {
      const check = validateMarksValue(
        Number(bulkMarksInput),
        selectedTarget.maxMarks,
      );
      if (!check.ok) {
        setBanner({
          type: "error",
          title: "Invalid bulk marks",
          message: check.error,
        });
        return;
      }
      marksValue = check.value ?? undefined;
    }

    const hasBulkRemarks = bulkRemarksInput.trim() !== "";
    const remarksValue = hasBulkRemarks ? bulkRemarksInput.trim() : undefined;

    setIsBulkSaving(true);
    try {
      const result = await bulkVerifySubmissions({
        targetType: selectedTarget.targetType,
        targetId: selectedTarget.id,
        studentIds: Array.from(selectedStudentIds),
        status: bulkStatus,
        marks: marksValue,
        facultyRemarks: remarksValue,
      });

      if (!result.ok || !result.data) {
        setBanner({
          type: "error",
          title: "Bulk verification failed",
          message:
            result.error ?? "Could not update the selected student records.",
        });
        return;
      }

      const updatedByStudent = new Map(
        result.data.results.map((r) => [r.studentId, r.submission]),
      );

      setRoster((prev) =>
        prev.map((row) => {
          const updated = updatedByStudent.get(row.studentId);
          return updated ? { ...row, submission: updated } : row;
        }),
      );

      setDrafts((prev) => {
        const next = { ...prev };
        for (const [sid, sub] of updatedByStudent.entries()) {
          next[sid] = {
            status: sub.status,
            marksInput: sub.marks !== null ? String(sub.marks) : "",
            remarksInput: sub.facultyRemarks ?? "",
            dirty: false,
            saving: false,
            error: null,
            savedAt: sub.verifiedAt ?? sub.updatedAt,
          };
        }
        return next;
      });

      setSelectedStudentIds(new Set());
      setBanner({
        type: "success",
        title: "Bulk verification saved",
        message: `Updated ${result.data.updatedCount} student ${result.data.updatedCount === 1 ? "submission" : "submissions"} to "${STATUS_LABELS[bulkStatus]}".`,
      });
    } finally {
      setIsBulkSaving(false);
    }
  }

  if (subjectGroups.length === 0) {
    return (
      <EmptyState
        title="No assigned sections to verify"
        description="Once you are assigned subjects and sections, student rosters for grading and verification will appear here."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Selector Bar: Subject -> Section -> Coursework */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Select Coursework to Verify
          </CardTitle>
          <CardDescription>
            Choose your subject, section, and assignment or lab experiment to
            load the student roster.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">1. Subject</span>
            <select
              value={selectedSubjectId}
              onChange={(e) => handleSubjectSelect(e.target.value)}
              aria-label="Select subject"
              className="h-10.5 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink"
            >
              {subjectGroups.map((group) => (
                <option key={group.subject.id} value={group.subject.id}>
                  {group.subject.code} — {group.subject.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">2. Section</span>
            <select
              value={selectedSectionId}
              onChange={(e) => handleSectionSelect(e.target.value)}
              aria-label="Select section"
              className="h-10.5 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink"
            >
              {(currentSubjectGroup?.sections ?? []).map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.displayName}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">
              3. Assignment or Lab Experiment
            </span>
            <select
              value={
                selectedTarget
                  ? `${selectedTarget.targetType}:${selectedTarget.id}`
                  : ""
              }
              onChange={(e) => handleCourseworkSelect(e.target.value)}
              aria-label="Select assignment or lab experiment"
              disabled={availableCoursework.length === 0}
              className="h-10.5 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink disabled:opacity-60"
            >
              {availableCoursework.length === 0 ? (
                <option value="">No coursework in this section yet</option>
              ) : (
                availableCoursework.map((opt) => (
                  <option
                    key={`${opt.targetType}:${opt.id}`}
                    value={`${opt.targetType}:${opt.id}`}
                  >
                    {opt.label}
                  </option>
                ))
              )}
            </select>
          </label>
        </CardContent>
      </Card>

      {rosterError ? (
        <ErrorState
          title="Unable to load verification roster"
          description={rosterError}
        />
      ) : null}

      {!selectedTarget ? (
        <EmptyState
          title="No assignment or lab experiment selected"
          description="Create an assignment or lab experiment for this section first, or pick another subject and section above."
        />
      ) : (
        <>
          {/* Selected Target KPI Header */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card>
              <CardContent className="pt-4">
                <p className="text-xs font-medium text-muted">
                  Section Roster
                </p>
                <p className="mt-1 text-2xl font-semibold text-ink">
                  {summaryCounts.total}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {selectedTarget.sectionName}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-xs font-medium text-muted">Verified</p>
                <p className="mt-1 text-2xl font-semibold text-success">
                  {summaryCounts.verified}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {summaryCounts.total > 0
                    ? `${Math.round((summaryCounts.verified / summaryCounts.total) * 100)}% of section`
                    : "No students"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-xs font-medium text-muted">
                  Awaiting Review
                </p>
                <p className="mt-1 text-2xl font-semibold text-ink">
                  {summaryCounts.pendingOrSubmitted}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  Pending or submitted
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-xs font-medium text-muted">
                  Revision / Rejected
                </p>
                <p className="mt-1 text-2xl font-semibold text-warning">
                  {summaryCounts.needsAction}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {selectedTarget.maxMarks !== null
                    ? `Max ${selectedTarget.maxMarks} marks`
                    : "Ungraded / Pass-Fail"}
                </p>
              </CardContent>
            </Card>
          </div>

          {progressSummary ? (
            <Card className="border-border bg-canvas/60">
              <CardContent className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold text-ink">
                    Section Self-Reported Completion (Privacy-Preserving Aggregate)
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Individual student checklists and personal notes remain
                    private. Aggregate counts only: {progressSummary.completedCount}{" "}
                    completed • {progressSummary.inProgressCount} in progress •{" "}
                    {progressSummary.notStartedCount} not started of{" "}
                    {progressSummary.totalStudents} students.
                  </p>
                </div>
                <Badge
                  variant={
                    progressSummary.completionRate >= 75
                      ? "success"
                      : progressSummary.completionRate >= 40
                        ? "info"
                        : "outline"
                  }
                  className="shrink-0"
                >
                  {Math.round(progressSummary.completionRate)}% Self-Completed
                </Badge>
              </CardContent>
            </Card>
          ) : null}

          {banner ? (
            banner.type === "success" ? (
              <SuccessState title={banner.title} description={banner.message} />
            ) : (
              <ErrorState title={banner.title} description={banner.message} />
            )
          ) : null}

          {/* Bulk Verification Bar */}
          <Card className="border-navy/25 bg-navy-soft/40">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckSquare
                    className="h-4 w-4 text-navy"
                    aria-hidden="true"
                  />
                  <CardTitle className="text-base">
                    Bulk Verification &amp; Grading
                  </CardTitle>
                  <Badge variant={selectedStudentIds.size > 0 ? "info" : "outline"}>
                    {selectedStudentIds.size} selected
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={selectAllVisible}
                    disabled={filteredRoster.length === 0}
                  >
                    Select All ({filteredRoster.length})
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={selectUnverifiedVisible}
                    disabled={filteredRoster.length === 0}
                  >
                    Select Unverified
                  </Button>
                  {selectedStudentIds.size > 0 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={clearSelection}
                    >
                      Clear
                    </Button>
                  ) : null}
                </div>
              </div>
            </CardHeader>

            <CardContent>
              <form
                onSubmit={handleBulkApply}
                className="grid gap-3 md:grid-cols-12 md:items-end"
              >
                <label className="block space-y-1 md:col-span-3">
                  <span className="text-xs font-semibold text-ink">
                    Bulk Status
                  </span>
                  <select
                    value={bulkStatus}
                    onChange={(e) =>
                      setBulkStatus(e.target.value as SubmissionStatus)
                    }
                    aria-label="Bulk verification status"
                    className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink"
                  >
                    {VALID_SUBMISSION_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 md:col-span-2">
                  <span className="text-xs font-semibold text-ink">
                    Uniform Marks{" "}
                    {selectedTarget.maxMarks !== null
                      ? `(0–${selectedTarget.maxMarks})`
                      : ""}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={selectedTarget.maxMarks ?? 999.99}
                    step="0.5"
                    value={bulkMarksInput}
                    onChange={(e) => setBulkMarksInput(e.target.value)}
                    placeholder="Keep existing"
                    aria-label="Bulk uniform marks"
                    className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink"
                  />
                </label>

                <label className="block space-y-1 md:col-span-4">
                  <span className="text-xs font-semibold text-ink">
                    Uniform Faculty Remark (optional)
                  </span>
                  <input
                    type="text"
                    maxLength={1000}
                    value={bulkRemarksInput}
                    onChange={(e) => setBulkRemarksInput(e.target.value)}
                    placeholder="Leave blank to keep individual remarks"
                    aria-label="Bulk faculty remark"
                    className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink"
                  />
                </label>

                <div className="md:col-span-3">
                  <Button
                    type="submit"
                    variant="primary"
                    className="w-full"
                    disabled={selectedStudentIds.size === 0}
                    isLoading={isBulkSaving}
                    loadingLabel="Applying..."
                  >
                    Apply to {selectedStudentIds.size} Selected
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Roster Table Card */}
          <Card>
            <CardHeader className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-base">
                    {selectedTarget.experimentNumber !== null
                      ? `Exp ${selectedTarget.experimentNumber}: ${selectedTarget.title}`
                      : selectedTarget.title}
                  </CardTitle>
                  <Badge variant="default">{selectedTarget.subjectCode}</Badge>
                  <Badge variant="accent">{selectedTarget.sectionName}</Badge>
                </div>
                <CardDescription className="mt-1">
                  Edit individual student verification status, marks, and
                  faculty remarks inline, or select multiple rows for bulk
                  updates.
                </CardDescription>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search roll no. or name..."
                    aria-label="Search students in roster"
                    className="h-9.5 rounded-xl border border-border bg-surface pr-3 pl-8 text-xs text-ink"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(
                      e.target.value as "all" | SubmissionStatus,
                    )
                  }
                  aria-label="Filter roster by submission status"
                  className="h-9.5 rounded-xl border border-border bg-surface px-2.5 text-xs text-ink"
                >
                  <option value="all">All Statuses</option>
                  {VALID_SUBMISSION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleExportCsv}
                  isLoading={isExportingCsv}
                  loadingLabel="Exporting..."
                  aria-label="Export verified marks as CSV"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Export CSV
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {filteredRoster.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    title={
                      roster.length === 0
                        ? "No active students enrolled in this section"
                        : "No students match your search or status filter"
                    }
                    description={
                      roster.length === 0
                        ? `Students assigned to ${selectedTarget.sectionName} will appear here once provisioned.`
                        : "Try clearing the search term or switching the status filter to All Statuses."
                    }
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-border bg-canvas text-xs font-semibold text-muted">
                        <th className="w-10 px-4 py-3">
                          <span className="sr-only">Select</span>
                        </th>
                        <th className="px-4 py-3">
                          <span className="inline-flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5" aria-hidden="true" />
                            Student
                          </span>
                        </th>
                        <th className="w-44 px-3 py-3">Verification Status</th>
                        <th className="w-28 px-3 py-3">
                          Marks
                          {selectedTarget.maxMarks !== null
                            ? ` / ${selectedTarget.maxMarks}`
                            : ""}
                        </th>
                        <th className="px-3 py-3">Faculty Remarks</th>
                        <th className="w-32 px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredRoster.map((student) => {
                        const draft = drafts[student.studentId] ?? {
                          status: student.submission.status,
                          marksInput:
                            student.submission.marks !== null
                              ? String(student.submission.marks)
                              : "",
                          remarksInput:
                            student.submission.facultyRemarks ?? "",
                          dirty: false,
                          saving: false,
                          error: null,
                          savedAt: student.submission.verifiedAt,
                        };
                        const isChecked = selectedStudentIds.has(
                          student.studentId,
                        );

                        return (
                          <tr
                            key={student.studentId}
                            className={
                              isChecked
                                ? "bg-navy-soft/40 transition-colors"
                                : "hover:bg-canvas/60 transition-colors"
                            }
                          >
                            <td className="px-4 py-3 align-top">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() =>
                                  toggleStudentSelected(student.studentId)
                                }
                                aria-label={`Select ${student.fullName}`}
                                className="mt-1 h-4 w-4 rounded border-border accent-navy"
                              />
                            </td>

                            <td className="px-4 py-3 align-top">
                              <p className="font-semibold text-ink">
                                {student.fullName}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                                {student.rollNumber ? (
                                  <span className="font-mono text-[11px] font-medium text-navy">
                                    {student.rollNumber}
                                  </span>
                                ) : null}
                                <span>{student.email}</span>
                              </div>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <SubmissionStatusBadge
                                  status={student.submission.status}
                                />
                                {student.progressStatus ? (
                                  <ProgressStatusBadge
                                    status={student.progressStatus}
                                  />
                                ) : null}
                                {draft.savedAt ? (
                                  <span className="text-[11px] text-muted">
                                    Updated{" "}
                                    {formatDateTimeShort(draft.savedAt)}
                                  </span>
                                ) : null}
                              </div>
                              {draft.error ? (
                                <p
                                  role="alert"
                                  className="mt-1.5 text-xs font-medium text-danger"
                                >
                                  {draft.error}
                                </p>
                              ) : null}
                            </td>

                            <td className="px-3 py-3 align-top">
                              <select
                                value={draft.status}
                                onChange={(e) =>
                                  updateDraft(student.studentId, {
                                    status: e.target.value as SubmissionStatus,
                                  })
                                }
                                aria-label={`Status for ${student.fullName}`}
                                className="h-9.5 w-full rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-ink"
                              >
                                {VALID_SUBMISSION_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {STATUS_LABELS[st]}
                                  </option>
                                ))}
                              </select>
                            </td>

                            <td className="px-3 py-3 align-top">
                              <input
                                type="number"
                                min={0}
                                max={selectedTarget.maxMarks ?? 999.99}
                                step="0.5"
                                value={draft.marksInput}
                                onChange={(e) =>
                                  updateDraft(student.studentId, {
                                    marksInput: e.target.value,
                                  })
                                }
                                placeholder="—"
                                aria-label={`Marks for ${student.fullName}`}
                                className="h-9.5 w-full rounded-lg border border-border bg-surface px-2.5 text-xs text-ink"
                              />
                            </td>

                            <td className="px-3 py-3 align-top">
                              <input
                                type="text"
                                maxLength={1000}
                                value={draft.remarksInput}
                                onChange={(e) =>
                                  updateDraft(student.studentId, {
                                    remarksInput: e.target.value,
                                  })
                                }
                                placeholder="Add faculty remark..."
                                aria-label={`Remarks for ${student.fullName}`}
                                className="h-9.5 w-full rounded-lg border border-border bg-surface px-2.5 text-xs text-ink"
                              />
                            </td>

                            <td className="px-4 py-3 text-right align-top">
                              <Button
                                type="button"
                                variant={draft.dirty ? "primary" : "outline"}
                                size="sm"
                                isLoading={draft.saving}
                                loadingLabel="Saving..."
                                onClick={() => handleSaveRow(student.studentId)}
                                aria-label={`Save verification for ${student.fullName}`}
                              >
                                {draft.dirty ? (
                                  <>
                                    <Save
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    Save
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2
                                      className="h-3.5 w-3.5 text-success"
                                      aria-hidden="true"
                                    />
                                    Saved
                                  </>
                                )}
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CheckSquare,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  createAssignment,
  deleteAssignment,
  toggleAssignmentPublish,
  updateAssignment,
} from "@/app/teacher/actions";
import { DeadlineBadge } from "@/components/student/status-badges";
import { AttachmentManager } from "@/components/teacher/attachment-manager";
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
  categorizeDeadline,
  type TeacherAssignmentItem,
  type TeacherSubjectGroup,
} from "@/lib/queries/teacher-helpers";

export interface AssignmentsManagerProps {
  subjectGroups: TeacherSubjectGroup[];
  initialAssignments: TeacherAssignmentItem[];
  initialSubjectFilter?: string;
  initialSectionFilter?: string;
  initialOpenCreate?: boolean;
}

function toDateTimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AssignmentsManager({
  subjectGroups,
  initialAssignments,
  initialSubjectFilter = "all",
  initialSectionFilter = "all",
  initialOpenCreate = false,
}: AssignmentsManagerProps) {
  const router = useRouter();
  const [assignments, setAssignments] =
    React.useState<TeacherAssignmentItem[]>(initialAssignments);
  const [subjectFilter, setSubjectFilter] =
    React.useState<string>(initialSubjectFilter);
  const [sectionFilter, setSectionFilter] =
    React.useState<string>(initialSectionFilter);
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | "published" | "draft"
  >("all");

  const [formMode, setFormMode] = React.useState<"closed" | "create" | "edit">(
    initialOpenCreate && subjectGroups.length > 0 ? "create" : "closed",
  );
  const [editingId, setEditingId] = React.useState<string | null>(null);

  const defaultSubjectId = subjectGroups[0]?.subject.id ?? "";
  const [formSubjectId, setFormSubjectId] =
    React.useState<string>(defaultSubjectId);
  const [formSectionIds, setFormSectionIds] = React.useState<string[]>(() =>
    subjectGroups[0] ? subjectGroups[0].sections.map((s) => s.id) : [],
  );
  const [formTitle, setFormTitle] = React.useState("");
  const [formDescription, setFormDescription] = React.useState("");
  const [formInstructions, setFormInstructions] = React.useState("");
  const [formDueAt, setFormDueAt] = React.useState("");
  const [formMaxMarks, setFormMaxMarks] = React.useState("10");
  const [formIsPublished, setFormIsPublished] = React.useState(true);

  const [isSaving, setIsSaving] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    title: string;
    message: string;
  } | null>(null);

  React.useEffect(() => {
    setAssignments(initialAssignments);
  }, [initialAssignments]);

  const allSections = React.useMemo(() => {
    const map = new Map<string, { id: string; displayName: string; code: string }>();
    for (const group of subjectGroups) {
      for (const sec of group.sections) {
        if (!map.has(sec.id)) {
          map.set(sec.id, sec);
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code));
  }, [subjectGroups]);

  const selectedFormGroup = React.useMemo(
    () => subjectGroups.find((g) => g.subject.id === formSubjectId) ?? null,
    [subjectGroups, formSubjectId],
  );

  const filteredAssignments = React.useMemo(() => {
    return assignments.filter((item) => {
      if (subjectFilter !== "all" && item.subjectId !== subjectFilter) {
        return false;
      }
      if (sectionFilter !== "all" && item.sectionId !== sectionFilter) {
        return false;
      }
      if (statusFilter === "published" && !item.isPublished) return false;
      if (statusFilter === "draft" && item.isPublished) return false;
      return true;
    });
  }, [assignments, subjectFilter, sectionFilter, statusFilter]);

  function openCreateForm() {
    setFeedback(null);
    const initialGroup =
      (subjectFilter !== "all"
        ? subjectGroups.find((g) => g.subject.id === subjectFilter)
        : null) ?? subjectGroups[0];
    setEditingId(null);
    setFormSubjectId(initialGroup?.subject.id ?? "");
    setFormSectionIds(initialGroup ? initialGroup.sections.map((s) => s.id) : []);
    setFormTitle("");
    setFormDescription("");
    setFormInstructions("");
    setFormDueAt("");
    setFormMaxMarks("10");
    setFormIsPublished(true);
    setFormMode("create");
  }

  function openEditForm(item: TeacherAssignmentItem) {
    setFeedback(null);
    setEditingId(item.id);
    setFormSubjectId(item.subjectId);
    setFormSectionIds([item.sectionId]);
    setFormTitle(item.title);
    setFormDescription(item.description ?? "");
    setFormInstructions(item.instructions ?? "");
    setFormDueAt(toDateTimeLocalValue(item.dueAt));
    setFormMaxMarks(item.maxMarks !== null ? String(item.maxMarks) : "");
    setFormIsPublished(item.isPublished);
    setFormMode("edit");
  }

  function handleFormSubjectChange(nextSubjectId: string) {
    setFormSubjectId(nextSubjectId);
    const group = subjectGroups.find((g) => g.subject.id === nextSubjectId);
    setFormSectionIds(group ? group.sections.map((s) => s.id) : []);
  }

  function toggleSectionSelection(sectionId: string) {
    setFormSectionIds((prev) =>
      prev.includes(sectionId)
        ? prev.filter((id) => id !== sectionId)
        : [...prev, sectionId],
    );
  }

  async function handleFormSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    setIsSaving(true);

    try {
      const parsedMaxMarks =
        formMaxMarks.trim() === "" ? null : Number(formMaxMarks);
      const dueIso = formDueAt ? new Date(formDueAt).toISOString() : null;

      if (formMode === "create") {
        const result = await createAssignment({
          subjectId: formSubjectId,
          sectionIds: formSectionIds,
          title: formTitle,
          description: formDescription || null,
          instructions: formInstructions || null,
          dueAt: dueIso,
          maxMarks: parsedMaxMarks,
          isPublished: formIsPublished,
        });

        if (!result.ok) {
          setFeedback({
            type: "error",
            title: "Could not create assignment",
            message: result.error ?? "Please review the fields and try again.",
          });
          return;
        }

        const count = result.data?.count ?? 1;
        setFormMode("closed");
        setFeedback({
          type: "success",
          title: "Assignment created",
          message: `Created assignment for ${count} ${count === 1 ? "section" : "sections"}. You can now attach private PDFs or reference photos below.`,
        });
        router.refresh();
      } else if (formMode === "edit" && editingId) {
        const result = await updateAssignment({
          id: editingId,
          title: formTitle,
          description: formDescription || null,
          instructions: formInstructions || null,
          dueAt: dueIso,
          maxMarks: parsedMaxMarks,
          isPublished: formIsPublished,
        });

        if (!result.ok) {
          setFeedback({
            type: "error",
            title: "Could not update assignment",
            message: result.error ?? "Please review the fields and try again.",
          });
          return;
        }

        setFormMode("closed");
        setEditingId(null);
        setFeedback({
          type: "success",
          title: "Assignment updated",
          message: "Your changes have been saved.",
        });
        router.refresh();
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleTogglePublish(item: TeacherAssignmentItem) {
    setFeedback(null);
    setBusyId(item.id);
    try {
      const result = await toggleAssignmentPublish({
        id: item.id,
        isPublished: !item.isPublished,
      });

      if (!result.ok) {
        setFeedback({
          type: "error",
          title: "Visibility update failed",
          message: result.error ?? "Unable to update publish state.",
        });
        return;
      }

      setAssignments((prev) =>
        prev.map((a) =>
          a.id === item.id ? { ...a, isPublished: !item.isPublished } : a,
        ),
      );
      setFeedback({
        type: "success",
        title: !item.isPublished
          ? "Assignment published"
          : "Assignment moved to draft",
        message: !item.isPublished
          ? `Students in ${item.sectionName} can now view "${item.title}".`
          : `"${item.title}" is now hidden from students in ${item.sectionName}.`,
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: TeacherAssignmentItem) {
    setFeedback(null);
    setBusyId(item.id);
    try {
      const result = await deleteAssignment({ id: item.id });
      if (!result.ok) {
        setFeedback({
          type: "error",
          title: "Delete failed",
          message: result.error ?? "Unable to delete assignment.",
        });
        return;
      }

      setAssignments((prev) => prev.filter((a) => a.id !== item.id));
      setFeedback({
        type: "success",
        title: "Assignment deleted",
        message: `Removed "${item.title}" (${item.sectionName}).`,
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  if (subjectGroups.length === 0) {
    return (
      <EmptyState
        title="No subject-section mappings assigned yet"
        description="Once the PIET department administrator maps you to subjects and sections in teacher_subject_sections, you can publish assignments here."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Toolbar & Filters */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">Subject</span>
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                aria-label="Filter assignments by subject"
                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink"
              >
                <option value="all">All Assigned Subjects</option>
                {subjectGroups.map((group) => (
                  <option key={group.subject.id} value={group.subject.id}>
                    {group.subject.code} — {group.subject.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">Section</span>
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                aria-label="Filter assignments by section"
                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink"
              >
                <option value="all">All Assigned Sections</option>
                {allSections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.displayName}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">
                Visibility
              </span>
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as "all" | "published" | "draft",
                  )
                }
                aria-label="Filter assignments by visibility"
                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink"
              >
                <option value="all">Published &amp; Drafts</option>
                <option value="published">Published Only</option>
                <option value="draft">Drafts Only</option>
              </select>
            </label>
          </div>

          <Button
            type="button"
            variant="primary"
            onClick={openCreateForm}
            className="shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Assignment
          </Button>
        </CardContent>
      </Card>

      {feedback ? (
        feedback.type === "success" ? (
          <SuccessState title={feedback.title} description={feedback.message} />
        ) : (
          <ErrorState title={feedback.title} description={feedback.message} />
        )
      ) : null}

      {/* Create / Edit Drawer Card */}
      {formMode !== "closed" ? (
        <Card className="border-navy/30 shadow-[var(--shadow-elevated)]">
          <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border pb-4">
            <div>
              <CardTitle>
                {formMode === "create"
                  ? "Publish New Assignment"
                  : "Edit Assignment"}
              </CardTitle>
              <CardDescription className="mt-1">
                {formMode === "create"
                  ? "Create once and publish to one or multiple assigned sections simultaneously."
                  : "Update title, instructions, deadline, marks, or visibility."}
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setFormMode("closed")}
              aria-label="Close assignment form"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Close
            </Button>
          </CardHeader>

          <CardContent className="pt-5">
            <form onSubmit={handleFormSubmit} className="space-y-4">
              {formMode === "create" ? (
                <div className="grid gap-4 lg:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink">
                      Subject *
                    </span>
                    <select
                      value={formSubjectId}
                      onChange={(e) => handleFormSubjectChange(e.target.value)}
                      required
                      className="h-10.5 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink"
                    >
                      {subjectGroups.map((group) => (
                        <option key={group.subject.id} value={group.subject.id}>
                          {group.subject.code} — {group.subject.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink">
                        Target Sections * ({formSectionIds.length} selected)
                      </span>
                      {selectedFormGroup &&
                      selectedFormGroup.sections.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => {
                            const allIds = selectedFormGroup.sections.map(
                              (s) => s.id,
                            );
                            setFormSectionIds(
                              formSectionIds.length === allIds.length
                                ? []
                                : allIds,
                            );
                          }}
                          className="text-xs font-semibold text-navy hover:underline"
                        >
                          {formSectionIds.length ===
                          selectedFormGroup.sections.length
                            ? "Clear all"
                            : "Select all sections"}
                        </button>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2 rounded-xl border border-border bg-canvas p-2.5">
                      {(selectedFormGroup?.sections ?? []).map((sec) => {
                        const checked = formSectionIds.includes(sec.id);
                        return (
                          <label
                            key={sec.id}
                            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                              checked
                                ? "border-navy bg-navy text-white"
                                : "border-border bg-surface text-ink hover:bg-surface-subtle"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSectionSelection(sec.id)}
                              className="sr-only"
                            />
                            <span>{sec.displayName}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="grid gap-4 lg:grid-cols-3">
                <label className="block space-y-1.5 lg:col-span-2">
                  <span className="text-xs font-semibold text-ink">
                    Assignment Title *
                  </span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={200}
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g., Unit 2 — Normalization & ER Modeling"
                    className="h-10.5 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink">
                      Max Marks
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={999.99}
                      step="0.5"
                      value={formMaxMarks}
                      onChange={(e) => setFormMaxMarks(e.target.value)}
                      placeholder="10"
                      className="h-10.5 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink">
                      Due Date
                    </span>
                    <input
                      type="datetime-local"
                      value={formDueAt}
                      onChange={(e) => setFormDueAt(e.target.value)}
                      className="h-10.5 w-full rounded-xl border border-border bg-surface px-2.5 text-xs text-ink"
                    />
                  </label>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink">
                    Summary / Description
                  </span>
                  <textarea
                    rows={3}
                    maxLength={5000}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Brief overview of the assignment topics and objectives."
                    className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-ink"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink">
                    Submission Instructions
                  </span>
                  <textarea
                    rows={3}
                    maxLength={5000}
                    value={formInstructions}
                    onChange={(e) => setFormInstructions(e.target.value)}
                    placeholder="Formatting rules, notebook/file expectations, viva or verification guidelines."
                    className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-ink"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={formIsPublished}
                    onChange={(e) => setFormIsPublished(e.target.checked)}
                    className="h-4 w-4 rounded border-border accent-navy"
                  />
                  <span>
                    Publish immediately to students in selected section(s)
                  </span>
                </label>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setFormMode("closed")}
                    disabled={isSaving}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    isLoading={isSaving}
                    loadingLabel="Saving..."
                    disabled={
                      formMode === "create" && formSectionIds.length === 0
                    }
                  >
                    {formMode === "create"
                      ? `Create for ${formSectionIds.length} ${formSectionIds.length === 1 ? "Section" : "Sections"}`
                      : "Save Changes"}
                  </Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Assignment Cards */}
      {filteredAssignments.length === 0 ? (
        <EmptyState
          title="No assignments match your current filters"
          description="Create a new assignment for your assigned sections or adjust the subject, section, and visibility filters above."
          action={
            <Button type="button" variant="primary" size="sm" onClick={openCreateForm}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create Assignment
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredAssignments.map((item) => {
            const deadline = categorizeDeadline(item.dueAt);
            const isBusy = busyId === item.id;
            return (
              <Card key={item.id}>
                <CardHeader className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="default">{item.subjectCode}</Badge>
                      <Badge variant="accent">{item.sectionName}</Badge>
                      <Badge variant={item.isPublished ? "success" : "outline"}>
                        {item.isPublished ? "Published" : "Draft"}
                      </Badge>
                      <DeadlineBadge
                        category={deadline.category}
                        label={deadline.label}
                      />
                      {item.maxMarks !== null ? (
                        <Badge variant="info">
                          Max {item.maxMarks} Marks
                        </Badge>
                      ) : null}
                    </div>
                    <CardTitle className="text-lg">{item.title}</CardTitle>
                    <p className="text-xs text-muted">
                      {item.subjectName}
                      {deadline.formattedDate ? (
                        <>
                          {" "}
                          •{" "}
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Due {deadline.formattedDate} ({deadline.relativeText})
                          </span>
                        </>
                      ) : null}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/teacher/submissions?type=assignment&id=${encodeURIComponent(item.id)}`}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-navy bg-navy px-3.5 text-xs font-semibold text-white transition-colors hover:bg-navy-hover"
                    >
                      <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      Verify ({item.counts.verifiedCount}/
                      {item.counts.totalStudents})
                    </Link>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleTogglePublish(item)}
                    >
                      {item.isPublished ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          Unpublish
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Publish
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => openEditForm(item)}
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      isLoading={isBusy}
                      onClick={() => handleDelete(item)}
                      className="text-danger hover:bg-danger-soft hover:text-danger"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-4">
                  {item.description || item.instructions ? (
                    <div className="grid gap-3 md:grid-cols-2">
                      {item.description ? (
                        <div className="rounded-xl bg-canvas p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                            Description
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-ink">
                            {item.description}
                          </p>
                        </div>
                      ) : null}
                      {item.instructions ? (
                        <div className="rounded-xl bg-canvas p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                            Instructions
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-ink">
                            {item.instructions}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                    <span>
                      <strong className="text-success">
                        {item.counts.verifiedCount}
                      </strong>{" "}
                      verified
                    </span>
                    <span>•</span>
                    <span>
                      <strong className="text-ink">
                        {item.counts.pendingCount + item.counts.submittedCount}
                      </strong>{" "}
                      awaiting review
                    </span>
                    {item.counts.needsRevisionCount > 0 ? (
                      <>
                        <span>•</span>
                        <span>
                          <strong className="text-warning">
                            {item.counts.needsRevisionCount}
                          </strong>{" "}
                          needs revision
                        </span>
                      </>
                    ) : null}
                    {item.counts.rejectedCount > 0 ? (
                      <>
                        <span>•</span>
                        <span>
                          <strong className="text-danger">
                            {item.counts.rejectedCount}
                          </strong>{" "}
                          rejected
                        </span>
                      </>
                    ) : null}
                  </div>

                  <div className="border-t border-border pt-3">
                    <AttachmentManager
                      targetType="assignment"
                      targetId={item.id}
                      initialAttachments={item.attachments}
                      compact
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

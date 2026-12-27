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
  FlaskConical,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  createLabExperiment,
  deleteLabExperiment,
  toggleLabExperimentPublish,
  updateLabExperiment,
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
  type TeacherLabExperimentItem,
  type TeacherSubjectGroup,
} from "@/lib/queries/teacher-helpers";

export interface LabsManagerProps {
  subjectGroups: TeacherSubjectGroup[];
  initialLabs: TeacherLabExperimentItem[];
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

export function LabsManager({
  subjectGroups,
  initialLabs,
  initialSubjectFilter = "all",
  initialSectionFilter = "all",
  initialOpenCreate = false,
}: LabsManagerProps) {
  const router = useRouter();
  const [labs, setLabs] =
    React.useState<TeacherLabExperimentItem[]>(initialLabs);
  const [subjectFilter, setSubjectFilter] =
    React.useState<string>(initialSubjectFilter);
  const [sectionFilter, setSectionFilter] =
    React.useState<string>(initialSectionFilter);
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | "published" | "draft"
  >("all");

  // Prioritize lab/both subjects as default selection, while still allowing any assigned subject.
  const preferredLabGroups = React.useMemo(() => {
    const labOnly = subjectGroups.filter(
      (g) => g.subject.subjectType === "lab" || g.subject.subjectType === "both",
    );
    return labOnly.length > 0 ? labOnly : subjectGroups;
  }, [subjectGroups]);

  const [formMode, setFormMode] = React.useState<"closed" | "create" | "edit">(
    initialOpenCreate && subjectGroups.length > 0 ? "create" : "closed",
  );
  const [editingId, setEditingId] = React.useState<string | null>(null);

  const defaultGroup = preferredLabGroups[0] ?? subjectGroups[0];
  const [formSubjectId, setFormSubjectId] = React.useState<string>(
    defaultGroup?.subject.id ?? "",
  );
  const [formSectionIds, setFormSectionIds] = React.useState<string[]>(() =>
    defaultGroup ? defaultGroup.sections.map((s) => s.id) : [],
  );
  const [formExpNumber, setFormExpNumber] = React.useState("1");
  const [formTitle, setFormTitle] = React.useState("");
  const [formAim, setFormAim] = React.useState("");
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
    setLabs(initialLabs);
  }, [initialLabs]);

  const allSections = React.useMemo(() => {
    const map = new Map<string, { id: string; displayName: string; code: string }>();
    for (const group of subjectGroups) {
      for (const sec of group.sections) {
        if (!map.has(sec.id)) map.set(sec.id, sec);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code));
  }, [subjectGroups]);

  const selectedFormGroup = React.useMemo(
    () => subjectGroups.find((g) => g.subject.id === formSubjectId) ?? null,
    [subjectGroups, formSubjectId],
  );

  const filteredLabs = React.useMemo(() => {
    return labs.filter((item) => {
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
  }, [labs, subjectFilter, sectionFilter, statusFilter]);

  function computeNextExpNumber(subjectId: string): number {
    const matching = labs.filter((l) => l.subjectId === subjectId);
    if (matching.length === 0) return 1;
    return Math.max(...matching.map((l) => l.experimentNumber)) + 1;
  }

  function openCreateForm() {
    setFeedback(null);
    const targetGroup =
      (subjectFilter !== "all"
        ? subjectGroups.find((g) => g.subject.id === subjectFilter)
        : null) ?? defaultGroup;
    const subjId = targetGroup?.subject.id ?? "";
    setEditingId(null);
    setFormSubjectId(subjId);
    setFormSectionIds(targetGroup ? targetGroup.sections.map((s) => s.id) : []);
    setFormExpNumber(String(computeNextExpNumber(subjId)));
    setFormTitle("");
    setFormAim("");
    setFormInstructions("");
    setFormDueAt("");
    setFormMaxMarks("10");
    setFormIsPublished(true);
    setFormMode("create");
  }

  function openEditForm(item: TeacherLabExperimentItem) {
    setFeedback(null);
    setEditingId(item.id);
    setFormSubjectId(item.subjectId);
    setFormSectionIds([item.sectionId]);
    setFormExpNumber(String(item.experimentNumber));
    setFormTitle(item.title);
    setFormAim(item.aim ?? "");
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
    setFormExpNumber(String(computeNextExpNumber(nextSubjectId)));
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
      const experimentNumber = Number(formExpNumber);

      if (formMode === "create") {
        const result = await createLabExperiment({
          subjectId: formSubjectId,
          sectionIds: formSectionIds,
          experimentNumber,
          title: formTitle,
          aim: formAim || null,
          instructions: formInstructions || null,
          dueAt: dueIso,
          maxMarks: parsedMaxMarks,
          isPublished: formIsPublished,
        });

        if (!result.ok) {
          setFeedback({
            type: "error",
            title: "Could not create lab experiment",
            message: result.error ?? "Please check the fields and retry.",
          });
          return;
        }

        const count = result.data?.count ?? 1;
        setFormMode("closed");
        setFeedback({
          type: "success",
          title: "Lab experiment created",
          message: `Published Experiment #${experimentNumber} for ${count} ${count === 1 ? "section" : "sections"}. Attach lab manual PDFs or circuit photos below.`,
        });
        router.refresh();
      } else if (formMode === "edit" && editingId) {
        const result = await updateLabExperiment({
          id: editingId,
          experimentNumber,
          title: formTitle,
          aim: formAim || null,
          instructions: formInstructions || null,
          dueAt: dueIso,
          maxMarks: parsedMaxMarks,
          isPublished: formIsPublished,
        });

        if (!result.ok) {
          setFeedback({
            type: "error",
            title: "Could not update lab experiment",
            message: result.error ?? "Please check the fields and retry.",
          });
          return;
        }

        setFormMode("closed");
        setEditingId(null);
        setFeedback({
          type: "success",
          title: "Lab experiment updated",
          message: "Your experiment changes have been saved.",
        });
        router.refresh();
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleTogglePublish(item: TeacherLabExperimentItem) {
    setFeedback(null);
    setBusyId(item.id);
    try {
      const result = await toggleLabExperimentPublish({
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

      setLabs((prev) =>
        prev.map((l) =>
          l.id === item.id ? { ...l, isPublished: !item.isPublished } : l,
        ),
      );
      setFeedback({
        type: "success",
        title: !item.isPublished
          ? "Lab experiment published"
          : "Lab experiment moved to draft",
        message: `Experiment ${item.experimentNumber} for ${item.sectionName} updated.`,
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: TeacherLabExperimentItem) {
    setFeedback(null);
    setBusyId(item.id);
    try {
      const result = await deleteLabExperiment({ id: item.id });
      if (!result.ok) {
        setFeedback({
          type: "error",
          title: "Delete failed",
          message: result.error ?? "Unable to delete lab experiment.",
        });
        return;
      }

      setLabs((prev) => prev.filter((l) => l.id !== item.id));
      setFeedback({
        type: "success",
        title: "Lab experiment deleted",
        message: `Removed Experiment ${item.experimentNumber}: "${item.title}".`,
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  if (subjectGroups.length === 0) {
    return (
      <EmptyState
        title="No lab subjects assigned yet"
        description="Once the PIET administrator maps you to laboratory subjects and sections, you can publish experiments and private lab manuals here."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters & Action */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">Subject</span>
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                aria-label="Filter labs by subject"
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
                aria-label="Filter labs by section"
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
                aria-label="Filter labs by visibility"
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
            New Lab Experiment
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

      {/* Create / Edit Form */}
      {formMode !== "closed" ? (
        <Card className="border-navy/30 shadow-[var(--shadow-elevated)]">
          <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border pb-4">
            <div>
              <CardTitle>
                {formMode === "create"
                  ? "Publish Lab Experiment"
                  : "Edit Lab Experiment"}
              </CardTitle>
              <CardDescription className="mt-1">
                {formMode === "create"
                  ? "Publish experiment aim, procedure, and deadline across one or multiple assigned sections."
                  : "Update experiment number, aim, instructions, deadline, or marks."}
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setFormMode("closed")}
              aria-label="Close lab experiment form"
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
                      Lab Subject *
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

              <div className="grid gap-4 lg:grid-cols-12">
                <label className="block space-y-1.5 lg:col-span-2">
                  <span className="text-xs font-semibold text-ink">
                    Exp. No. *
                  </span>
                  <input
                    type="number"
                    required
                    min={1}
                    max={99}
                    value={formExpNumber}
                    onChange={(e) => setFormExpNumber(e.target.value)}
                    className="h-10.5 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink"
                  />
                </label>

                <label className="block space-y-1.5 lg:col-span-5">
                  <span className="text-xs font-semibold text-ink">
                    Experiment Title *
                  </span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={200}
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g., SQL Joins, Views & Aggregate Queries"
                    className="h-10.5 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink"
                  />
                </label>

                <label className="block space-y-1.5 lg:col-span-2">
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

                <label className="block space-y-1.5 lg:col-span-3">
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

              <div className="grid gap-4 lg:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink">
                    Experiment Aim
                  </span>
                  <textarea
                    rows={3}
                    maxLength={5000}
                    value={formAim}
                    onChange={(e) => setFormAim(e.target.value)}
                    placeholder="State the objective / aim of this laboratory experiment."
                    className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-ink"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink">
                    Procedure &amp; Lab Record Instructions
                  </span>
                  <textarea
                    rows={3}
                    maxLength={5000}
                    value={formInstructions}
                    onChange={(e) => setFormInstructions(e.target.value)}
                    placeholder="Step-by-step instructions, expected output screenshots, viva questions."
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

      {/* Lab Experiment Cards */}
      {filteredLabs.length === 0 ? (
        <EmptyState
          title="No lab experiments found"
          description="Create a new numbered lab experiment and upload private lab manual PDFs or reference photos for your sections."
          action={
            <Button type="button" variant="primary" size="sm" onClick={openCreateForm}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Lab Experiment
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredLabs.map((item) => {
            const deadline = categorizeDeadline(item.dueAt);
            const isBusy = busyId === item.id;
            return (
              <Card key={item.id}>
                <CardHeader className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="default">
                        <FlaskConical
                          className="mr-1 h-3 w-3"
                          aria-hidden="true"
                        />
                        Exp {item.experimentNumber}
                      </Badge>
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
                      href={`/teacher/submissions?type=lab_experiment&id=${encodeURIComponent(item.id)}`}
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
                      aria-label={`Delete Experiment ${item.experimentNumber}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-4">
                  {item.aim || item.instructions ? (
                    <div className="grid gap-3 md:grid-cols-2">
                      {item.aim ? (
                        <div className="rounded-xl bg-canvas p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                            Aim
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-ink">
                            {item.aim}
                          </p>
                        </div>
                      ) : null}
                      {item.instructions ? (
                        <div className="rounded-xl bg-canvas p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                            Procedure &amp; Instructions
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-ink">
                            {item.instructions}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="border-t border-border pt-3">
                    <AttachmentManager
                      targetType="lab_experiment"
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

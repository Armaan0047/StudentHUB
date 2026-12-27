"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Edit3,
  Layers,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  createSection,
  createSemester,
  createSubject,
  deleteSection,
  deleteSemester,
  deleteSubject,
  setActiveSemester,
  updateSection,
  updateSemester,
  updateSubject,
} from "@/app/admin/actions";
import { SubjectTypeBadge } from "@/components/student/status-badges";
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
import { cn } from "@/lib/cn";
import {
  deriveYearOfStudy,
  type AdminSectionItem,
  type AdminSemesterItem,
  type AdminSubjectItem,
} from "@/lib/queries/admin-helpers";
import type { SubjectType } from "@/lib/supabase/database.types";

export type AcademicsTab = "semesters" | "sections" | "subjects";

export interface AcademicsManagerProps {
  semesters: AdminSemesterItem[];
  sections: AdminSectionItem[];
  subjects: AdminSubjectItem[];
  initialTab?: AcademicsTab;
}

export function AcademicsManager({
  semesters,
  sections,
  subjects,
  initialTab = "semesters",
}: AcademicsManagerProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<AcademicsTab>(initialTab);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const defaultSemesterId =
    semesters.find((s) => s.isActive)?.id ?? semesters[0]?.id ?? "";

  // ---------------- Semesters state ----------------
  const [semFormOpen, setSemFormOpen] = React.useState(false);
  const [editingSemesterId, setEditingSemesterId] = React.useState<
    string | null
  >(null);
  const [semAcademicYear, setSemAcademicYear] = React.useState("2025-26");
  const [semNumber, setSemNumber] = React.useState(4);
  const [semYearOfStudy, setSemYearOfStudy] = React.useState(2);
  const [semName, setSemName] = React.useState("");
  const [semIsActive, setSemIsActive] = React.useState(false);
  const [confirmDeleteSemId, setConfirmDeleteSemId] = React.useState<
    string | null
  >(null);

  // ---------------- Sections state ----------------
  const [secFilterSemesterId, setSecFilterSemesterId] =
    React.useState<string>("all");
  const [secFormOpen, setSecFormOpen] = React.useState(false);
  const [editingSectionId, setEditingSectionId] = React.useState<string | null>(
    null,
  );
  const [secSemesterId, setSecSemesterId] = React.useState(defaultSemesterId);
  const [secCode, setSecCode] = React.useState("");
  const [secBranch, setSecBranch] = React.useState("CS");
  const [secDisplayName, setSecDisplayName] = React.useState("");
  const [secIsActive, setSecIsActive] = React.useState(true);
  const [confirmDeleteSecId, setConfirmDeleteSecId] = React.useState<
    string | null
  >(null);

  // ---------------- Subjects state ----------------
  const [subjFilterSemesterId, setSubjFilterSemesterId] =
    React.useState<string>("all");
  const [subjFilterType, setSubjFilterType] = React.useState<
    "all" | SubjectType
  >("all");
  const [subjFormOpen, setSubjFormOpen] = React.useState(false);
  const [editingSubjectId, setEditingSubjectId] = React.useState<string | null>(
    null,
  );
  const [subjSemesterId, setSubjSemesterId] = React.useState(defaultSemesterId);
  const [subjCode, setSubjCode] = React.useState("");
  const [subjName, setSubjName] = React.useState("");
  const [subjType, setSubjType] = React.useState<SubjectType>("theory");
  const [subjCredits, setSubjCredits] = React.useState("3");
  const [subjIsActive, setSubjIsActive] = React.useState(true);
  const [confirmDeleteSubjId, setConfirmDeleteSubjId] = React.useState<
    string | null
  >(null);

  function clearFeedback() {
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  // ---- Semester Handlers ----
  function openNewSemesterForm() {
    clearFeedback();
    setEditingSemesterId(null);
    setSemAcademicYear("2026-27");
    setSemNumber(5);
    setSemYearOfStudy(3);
    setSemName("B.Tech 3rd Year — Semester 5");
    setSemIsActive(false);
    setSemFormOpen(true);
  }

  function openEditSemesterForm(sem: AdminSemesterItem) {
    clearFeedback();
    setEditingSemesterId(sem.id);
    setSemAcademicYear(sem.academicYear);
    setSemNumber(sem.semesterNumber);
    setSemYearOfStudy(sem.yearOfStudy);
    setSemName(sem.name);
    setSemIsActive(sem.isActive);
    setSemFormOpen(true);
  }

  async function handleSaveSemester(e: React.FormEvent) {
    e.preventDefault();
    clearFeedback();
    setBusyId(editingSemesterId ?? "new-semester");
    const payload = {
      academicYear: semAcademicYear,
      yearOfStudy: semYearOfStudy,
      semesterNumber: semNumber,
      name: semName,
      isActive: semIsActive,
    };

    const res = editingSemesterId
      ? await updateSemester({ id: editingSemesterId, ...payload })
      : await createSemester(payload);

    setBusyId(null);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to save semester.");
      return;
    }

    setSuccessMsg(
      editingSemesterId
        ? "Semester updated successfully."
        : "Semester created successfully.",
    );
    setSemFormOpen(false);
    setEditingSemesterId(null);
    router.refresh();
  }

  async function handleSetActiveSemester(semesterId: string) {
    clearFeedback();
    setBusyId(`activate-${semesterId}`);
    const res = await setActiveSemester(semesterId);
    setBusyId(null);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to switch active semester.");
      return;
    }
    setSuccessMsg("Active institutional semester updated.");
    router.refresh();
  }

  async function handleDeleteSemester(semesterId: string) {
    clearFeedback();
    setBusyId(`delete-sem-${semesterId}`);
    const res = await deleteSemester(semesterId);
    setBusyId(null);
    setConfirmDeleteSemId(null);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to delete semester.");
      return;
    }
    setSuccessMsg("Semester deleted.");
    router.refresh();
  }

  // ---- Section Handlers ----
  function openNewSectionForm() {
    clearFeedback();
    setEditingSectionId(null);
    setSecSemesterId(
      secFilterSemesterId !== "all" ? secFilterSemesterId : defaultSemesterId,
    );
    setSecCode("");
    setSecBranch("CS");
    setSecDisplayName("");
    setSecIsActive(true);
    setSecFormOpen(true);
  }

  function openEditSectionForm(sec: AdminSectionItem) {
    clearFeedback();
    setEditingSectionId(sec.id);
    setSecSemesterId(sec.semesterId);
    setSecCode(sec.code);
    setSecBranch(sec.branch);
    setSecDisplayName(sec.displayName);
    setSecIsActive(sec.isActive);
    setSecFormOpen(true);
  }

  async function handleSaveSection(e: React.FormEvent) {
    e.preventDefault();
    clearFeedback();
    setBusyId(editingSectionId ?? "new-section");
    const payload = {
      semesterId: secSemesterId,
      code: secCode,
      branch: secBranch,
      displayName: secDisplayName,
      isActive: secIsActive,
    };

    const res = editingSectionId
      ? await updateSection({ id: editingSectionId, ...payload })
      : await createSection(payload);

    setBusyId(null);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to save section.");
      return;
    }

    setSuccessMsg(
      editingSectionId
        ? "Section updated successfully."
        : "Section created successfully.",
    );
    setSecFormOpen(false);
    setEditingSectionId(null);
    router.refresh();
  }

  async function handleDeleteSection(sectionId: string) {
    clearFeedback();
    setBusyId(`delete-sec-${sectionId}`);
    const res = await deleteSection(sectionId);
    setBusyId(null);
    setConfirmDeleteSecId(null);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to delete section.");
      return;
    }
    setSuccessMsg("Section deleted.");
    router.refresh();
  }

  // ---- Subject Handlers ----
  function openNewSubjectForm() {
    clearFeedback();
    setEditingSubjectId(null);
    setSubjSemesterId(
      subjFilterSemesterId !== "all" ? subjFilterSemesterId : defaultSemesterId,
    );
    setSubjCode("");
    setSubjName("");
    setSubjType("theory");
    setSubjCredits("3");
    setSubjIsActive(true);
    setSubjFormOpen(true);
  }

  function openEditSubjectForm(subj: AdminSubjectItem) {
    clearFeedback();
    setEditingSubjectId(subj.id);
    setSubjSemesterId(subj.semesterId);
    setSubjCode(subj.code);
    setSubjName(subj.name);
    setSubjType(subj.subjectType);
    setSubjCredits(String(subj.credits));
    setSubjIsActive(subj.isActive);
    setSubjFormOpen(true);
  }

  async function handleSaveSubject(e: React.FormEvent) {
    e.preventDefault();
    clearFeedback();
    const parsedCredits = Number(subjCredits);
    if (!Number.isFinite(parsedCredits)) {
      setErrorMsg("Credits must be a valid number between 0 and 10.");
      return;
    }

    setBusyId(editingSubjectId ?? "new-subject");
    const payload = {
      semesterId: subjSemesterId,
      code: subjCode,
      name: subjName,
      subjectType: subjType,
      credits: parsedCredits,
      isActive: subjIsActive,
    };

    const res = editingSubjectId
      ? await updateSubject({ id: editingSubjectId, ...payload })
      : await createSubject(payload);

    setBusyId(null);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to save subject.");
      return;
    }

    setSuccessMsg(
      editingSubjectId
        ? "Subject updated successfully."
        : "Subject created successfully.",
    );
    setSubjFormOpen(false);
    setEditingSubjectId(null);
    router.refresh();
  }

  async function handleDeleteSubject(subjectId: string) {
    clearFeedback();
    setBusyId(`delete-subj-${subjectId}`);
    const res = await deleteSubject(subjectId);
    setBusyId(null);
    setConfirmDeleteSubjId(null);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to delete subject.");
      return;
    }
    setSuccessMsg("Subject deleted.");
    router.refresh();
  }

  const filteredSections = sections.filter(
    (s) => secFilterSemesterId === "all" || s.semesterId === secFilterSemesterId,
  );

  const filteredSubjects = subjects.filter((s) => {
    if (
      subjFilterSemesterId !== "all" &&
      s.semesterId !== subjFilterSemesterId
    ) {
      return false;
    }
    if (subjFilterType !== "all" && s.subjectType !== subjFilterType) {
      return false;
    }
    return true;
  });

  const tabs: {
    id: AcademicsTab;
    label: string;
    count: number;
    icon: React.ReactNode;
  }[] = [
    {
      id: "semesters",
      label: "Semesters",
      count: semesters.length,
      icon: <Calendar className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: "sections",
      label: "Sections",
      count: sections.length,
      icon: <Layers className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: "subjects",
      label: "Subjects",
      count: subjects.length,
      icon: <BookOpen className="h-4 w-4" aria-hidden="true" />,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Tab Bar */}
      <div
        role="tablist"
        aria-label="Academic structure modules"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface p-2 shadow-[var(--shadow-card)]"
      >
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                clearFeedback();
                setActiveTab(tab.id);
              }}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer",
                isSelected
                  ? "bg-navy text-white"
                  : "text-muted hover:bg-surface-subtle hover:text-ink",
              )}
            >
              {tab.icon}
              <span>{tab.label}</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs",
                  isSelected
                    ? "bg-white/20 text-white"
                    : "bg-surface-subtle text-muted",
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {errorMsg ? (
        <ErrorState title="Action could not be completed" description={errorMsg} />
      ) : null}
      {successMsg ? (
        <SuccessState title="Changes saved" description={successMsg} />
      ) : null}

      {/* ======================= SEMESTERS TAB ======================= */}
      {activeTab === "semesters" ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-ink">
                Academic Semesters
              </h2>
              <p className="text-sm text-muted">
                Configure current and future PIET academic semesters and switch
                the institution-wide active semester.
              </p>
            </div>
            <Button size="sm" onClick={openNewSemesterForm}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Semester
            </Button>
          </div>

          {semFormOpen ? (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>
                    {editingSemesterId ? "Edit Semester" : "Create Semester"}
                  </CardTitle>
                  <CardDescription>
                    Academic year must use YYYY-YY format (e.g., 2025-26).
                  </CardDescription>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Close semester form"
                  onClick={() => setSemFormOpen(false)}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleSaveSemester}
                  className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="sem-name"
                      className="block text-xs font-semibold text-ink"
                    >
                      Semester Name
                    </label>
                    <input
                      id="sem-name"
                      type="text"
                      required
                      value={semName}
                      onChange={(e) => setSemName(e.target.value)}
                      placeholder="B.Tech 2nd Year — Semester 4"
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sem-academic-year"
                      className="block text-xs font-semibold text-ink"
                    >
                      Academic Year
                    </label>
                    <input
                      id="sem-academic-year"
                      type="text"
                      required
                      value={semAcademicYear}
                      onChange={(e) => setSemAcademicYear(e.target.value)}
                      placeholder="2025-26"
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sem-number"
                      className="block text-xs font-semibold text-ink"
                    >
                      Semester Number (1–8)
                    </label>
                    <input
                      id="sem-number"
                      type="number"
                      min={1}
                      max={8}
                      required
                      value={semNumber}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        setSemNumber(n);
                        if (n >= 1 && n <= 8) {
                          setSemYearOfStudy(deriveYearOfStudy(n));
                        }
                      }}
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sem-year-of-study"
                      className="block text-xs font-semibold text-ink"
                    >
                      Year of Study (1–4)
                    </label>
                    <input
                      id="sem-year-of-study"
                      type="number"
                      min={1}
                      max={4}
                      required
                      value={semYearOfStudy}
                      onChange={(e) =>
                        setSemYearOfStudy(Number(e.target.value))
                      }
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end pb-2 sm:col-span-2">
                    <label className="inline-flex items-center gap-2 text-sm font-medium text-ink cursor-pointer">
                      <input
                        type="checkbox"
                        checked={semIsActive}
                        onChange={(e) => setSemIsActive(e.target.checked)}
                        className="h-4 w-4 rounded border-border accent-navy"
                      />
                      Set as institution-wide active semester
                    </label>
                  </div>
                  <div className="flex items-end justify-end gap-2 sm:col-span-2 lg:col-span-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSemFormOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      isLoading={busyId === (editingSemesterId ?? "new-semester")}
                    >
                      {editingSemesterId ? "Save Changes" : "Create Semester"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {semesters.length === 0 ? (
            <EmptyState
              title="No semesters configured yet"
              description="Add your first academic semester to begin configuring sections and subjects."
            />
          ) : (
            <div className="grid gap-3">
              {semesters.map((sem) => (
                <Card key={sem.id}>
                  <CardContent className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-ink">
                          {sem.name}
                        </h3>
                        {sem.isActive ? (
                          <Badge variant="success">Active Semester</Badge>
                        ) : (
                          <Badge variant="outline">Inactive</Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted">
                        Academic Year {sem.academicYear} • Year {sem.yearOfStudy}{" "}
                        • Semester {sem.semesterNumber} •{" "}
                        <span className="font-medium text-ink">
                          {sem.sectionCount}{" "}
                          {sem.sectionCount === 1 ? "section" : "sections"}
                        </span>{" "}
                        •{" "}
                        <span className="font-medium text-ink">
                          {sem.subjectCount}{" "}
                          {sem.subjectCount === 1 ? "subject" : "subjects"}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!sem.isActive ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          isLoading={busyId === `activate-${sem.id}`}
                          onClick={() => handleSetActiveSemester(sem.id)}
                        >
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          Set Active
                        </Button>
                      ) : null}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditSemesterForm(sem)}
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      {confirmDeleteSemId === sem.id ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="danger"
                            size="sm"
                            isLoading={busyId === `delete-sem-${sem.id}`}
                            onClick={() => handleDeleteSemester(sem.id)}
                          >
                            Confirm Delete
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmDeleteSemId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Delete ${sem.name}`}
                          onClick={() => setConfirmDeleteSemId(sem.id)}
                        >
                          <Trash2
                            className="h-3.5 w-3.5 text-danger"
                            aria-hidden="true"
                          />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* ======================= SECTIONS TAB ======================= */}
      {activeTab === "sections" ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-ink">
                Academic Sections
              </h2>
              <p className="text-sm text-muted">
                Manage B.Tech 2nd Year sections (A–C CS, D CS(R)) and configure
                sections for future semesters.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter sections by semester"
                value={secFilterSemesterId}
                onChange={(e) => setSecFilterSemesterId(e.target.value)}
                className="h-9 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink focus:border-navy focus:outline-none"
              >
                <option value="all">All Semesters</option>
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.academicYear})
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                onClick={openNewSectionForm}
                disabled={semesters.length === 0}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Section
              </Button>
            </div>
          </div>

          {secFormOpen ? (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>
                    {editingSectionId ? "Edit Section" : "Create Section"}
                  </CardTitle>
                  <CardDescription>
                    Example: Code &ldquo;D&rdquo;, Branch &ldquo;CS(R)&rdquo;,
                    Display Name &ldquo;Section D — CS(R)&rdquo;.
                  </CardDescription>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Close section form"
                  onClick={() => setSecFormOpen(false)}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleSaveSection}
                  className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="sec-semester"
                      className="block text-xs font-semibold text-ink"
                    >
                      Semester
                    </label>
                    <select
                      id="sec-semester"
                      required
                      value={secSemesterId}
                      onChange={(e) => setSecSemesterId(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                    >
                      {semesters.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.academicYear})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="sec-code"
                      className="block text-xs font-semibold text-ink"
                    >
                      Section Code
                    </label>
                    <input
                      id="sec-code"
                      type="text"
                      required
                      value={secCode}
                      onChange={(e) => setSecCode(e.target.value)}
                      placeholder="A"
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sec-branch"
                      className="block text-xs font-semibold text-ink"
                    >
                      Branch
                    </label>
                    <input
                      id="sec-branch"
                      type="text"
                      required
                      value={secBranch}
                      onChange={(e) => setSecBranch(e.target.value)}
                      placeholder="CS or CS(R)"
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="sec-display-name"
                      className="block text-xs font-semibold text-ink"
                    >
                      Display Name
                    </label>
                    <input
                      id="sec-display-name"
                      type="text"
                      required
                      value={secDisplayName}
                      onChange={(e) => setSecDisplayName(e.target.value)}
                      placeholder="Section A — CS"
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-sm font-medium text-ink cursor-pointer">
                      <input
                        type="checkbox"
                        checked={secIsActive}
                        onChange={(e) => setSecIsActive(e.target.checked)}
                        className="h-4 w-4 rounded border-border accent-navy"
                      />
                      Active section
                    </label>
                  </div>
                  <div className="flex items-end justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSecFormOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      isLoading={busyId === (editingSectionId ?? "new-section")}
                    >
                      {editingSectionId ? "Save Changes" : "Create Section"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {filteredSections.length === 0 ? (
            <EmptyState
              title="No sections match this filter"
              description="Create a section for the selected semester to enroll students and map faculty."
            />
          ) : (
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-surface-subtle/70 text-xs font-semibold uppercase tracking-wider text-muted">
                      <th className="px-4 py-3">Section</th>
                      <th className="px-4 py-3">Code / Branch</th>
                      <th className="px-4 py-3">Semester</th>
                      <th className="px-4 py-3">Active Students</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredSections.map((sec) => (
                      <tr key={sec.id} className="hover:bg-surface-subtle/40">
                        <td className="px-4 py-3 font-semibold text-ink">
                          {sec.displayName}
                        </td>
                        <td className="px-4 py-3 text-muted">
                          <span className="font-mono text-xs text-ink">
                            {sec.code}
                          </span>{" "}
                          • {sec.branch}
                        </td>
                        <td className="px-4 py-3 text-muted">
                          {sec.semesterName}
                          {sec.semesterIsActive ? (
                            <Badge variant="default" className="ml-2">
                              Active Sem
                            </Badge>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 font-medium text-ink">
                          {sec.studentCount}
                        </td>
                        <td className="px-4 py-3">
                          {sec.isActive ? (
                            <Badge variant="success">Active</Badge>
                          ) : (
                            <Badge variant="outline">Inactive</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditSectionForm(sec)}
                            >
                              <Edit3
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Edit
                            </Button>
                            {confirmDeleteSecId === sec.id ? (
                              <>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  isLoading={busyId === `delete-sec-${sec.id}`}
                                  onClick={() => handleDeleteSection(sec.id)}
                                >
                                  Confirm
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setConfirmDeleteSecId(null)}
                                >
                                  Cancel
                                </Button>
                              </>
                            ) : (
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Delete ${sec.displayName}`}
                                onClick={() => setConfirmDeleteSecId(sec.id)}
                              >
                                <Trash2
                                  className="h-3.5 w-3.5 text-danger"
                                  aria-hidden="true"
                                />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </div>
      ) : null}

      {/* ======================= SUBJECTS TAB ======================= */}
      {activeTab === "subjects" ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-ink">
                Curriculum Subjects
              </h2>
              <p className="text-sm text-muted">
                Configure theory, lab, and combined subjects per semester with
                credit weights.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter subjects by semester"
                value={subjFilterSemesterId}
                onChange={(e) => setSubjFilterSemesterId(e.target.value)}
                className="h-9 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink focus:border-navy focus:outline-none"
              >
                <option value="all">All Semesters</option>
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.academicYear})
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter subjects by component"
                value={subjFilterType}
                onChange={(e) =>
                  setSubjFilterType(e.target.value as "all" | SubjectType)
                }
                className="h-9 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink focus:border-navy focus:outline-none"
              >
                <option value="all">All Components</option>
                <option value="theory">Theory</option>
                <option value="lab">Lab</option>
                <option value="both">Theory + Lab</option>
              </select>
              <Button
                size="sm"
                onClick={openNewSubjectForm}
                disabled={semesters.length === 0}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Subject
              </Button>
            </div>
          </div>

          {subjFormOpen ? (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>
                    {editingSubjectId ? "Edit Subject" : "Create Subject"}
                  </CardTitle>
                  <CardDescription>
                    Subject code must be unique within the selected semester.
                  </CardDescription>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Close subject form"
                  onClick={() => setSubjFormOpen(false)}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleSaveSubject}
                  className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="subj-semester"
                      className="block text-xs font-semibold text-ink"
                    >
                      Semester
                    </label>
                    <select
                      id="subj-semester"
                      required
                      value={subjSemesterId}
                      onChange={(e) => setSubjSemesterId(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                    >
                      {semesters.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.academicYear})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="subj-code"
                      className="block text-xs font-semibold text-ink"
                    >
                      Subject Code
                    </label>
                    <input
                      id="subj-code"
                      type="text"
                      required
                      value={subjCode}
                      onChange={(e) => setSubjCode(e.target.value)}
                      placeholder="4CS4-05"
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="subj-component"
                      className="block text-xs font-semibold text-ink"
                    >
                      Component
                    </label>
                    <select
                      id="subj-component"
                      value={subjType}
                      onChange={(e) =>
                        setSubjType(e.target.value as SubjectType)
                      }
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                    >
                      <option value="theory">Theory</option>
                      <option value="lab">Lab</option>
                      <option value="both">Theory + Lab</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="subj-name"
                      className="block text-xs font-semibold text-ink"
                    >
                      Subject Name
                    </label>
                    <input
                      id="subj-name"
                      type="text"
                      required
                      value={subjName}
                      onChange={(e) => setSubjName(e.target.value)}
                      placeholder="Database Management Systems"
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="subj-credits"
                      className="block text-xs font-semibold text-ink"
                    >
                      Credits (0–10)
                    </label>
                    <input
                      id="subj-credits"
                      type="number"
                      step="0.5"
                      min={0}
                      max={10}
                      required
                      value={subjCredits}
                      onChange={(e) => setSubjCredits(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-sm font-medium text-ink cursor-pointer">
                      <input
                        type="checkbox"
                        checked={subjIsActive}
                        onChange={(e) => setSubjIsActive(e.target.checked)}
                        className="h-4 w-4 rounded border-border accent-navy"
                      />
                      Active subject
                    </label>
                  </div>
                  <div className="flex items-end justify-end gap-2 sm:col-span-2 lg:col-span-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSubjFormOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      isLoading={busyId === (editingSubjectId ?? "new-subject")}
                    >
                      {editingSubjectId ? "Save Changes" : "Create Subject"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {filteredSubjects.length === 0 ? (
            <EmptyState
              title="No subjects match the current filters"
              description="Add a subject or adjust your semester and component filters."
            />
          ) : (
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-surface-subtle/70 text-xs font-semibold uppercase tracking-wider text-muted">
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Subject</th>
                      <th className="px-4 py-3">Component</th>
                      <th className="px-4 py-3">Semester</th>
                      <th className="px-4 py-3">Credits</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredSubjects.map((subj) => (
                      <tr key={subj.id} className="hover:bg-surface-subtle/40">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-navy">
                          {subj.code}
                        </td>
                        <td className="px-4 py-3 font-medium text-ink">
                          {subj.name}
                        </td>
                        <td className="px-4 py-3">
                          <SubjectTypeBadge type={subj.subjectType} />
                        </td>
                        <td className="px-4 py-3 text-muted">
                          {subj.semesterName}
                        </td>
                        <td className="px-4 py-3 text-ink">{subj.credits}</td>
                        <td className="px-4 py-3">
                          {subj.isActive ? (
                            <Badge variant="success">Active</Badge>
                          ) : (
                            <Badge variant="outline">Inactive</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditSubjectForm(subj)}
                            >
                              <Edit3
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Edit
                            </Button>
                            {confirmDeleteSubjId === subj.id ? (
                              <>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  isLoading={
                                    busyId === `delete-subj-${subj.id}`
                                  }
                                  onClick={() => handleDeleteSubject(subj.id)}
                                >
                                  Confirm
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setConfirmDeleteSubjId(null)}
                                >
                                  Cancel
                                </Button>
                              </>
                            ) : (
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Delete ${subj.code}`}
                                onClick={() => setConfirmDeleteSubjId(subj.id)}
                              >
                                <Trash2
                                  className="h-3.5 w-3.5 text-danger"
                                  aria-hidden="true"
                                />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </div>
      ) : null}
    </div>
  );
}

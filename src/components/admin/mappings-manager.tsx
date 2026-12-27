"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Link2,
  Plus,
  Trash2,
} from "lucide-react";
import {
  createTeacherMapping,
  deleteTeacherMapping,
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
import {
  computeUnmappedSubjectSections,
  type AdminMappingItem,
  type AdminSectionItem,
  type AdminSemesterItem,
  type AdminSubjectItem,
  type AdminUserItem,
} from "@/lib/queries/admin-helpers";

export interface MappingsManagerProps {
  semesters: AdminSemesterItem[];
  sections: AdminSectionItem[];
  subjects: AdminSubjectItem[];
  teachers: AdminUserItem[];
  mappings: AdminMappingItem[];
}

export function MappingsManager({
  semesters,
  sections,
  subjects,
  teachers,
  mappings,
}: MappingsManagerProps) {
  const router = useRouter();
  const activeSemesterId =
    semesters.find((s) => s.isActive)?.id ?? semesters[0]?.id ?? "";

  // Assignment form state
  const [formSemesterId, setFormSemesterId] =
    React.useState<string>(activeSemesterId);
  const [selectedTeacherId, setSelectedTeacherId] = React.useState<string>(
    teachers.find((t) => t.isActive)?.id ?? "",
  );
  const [selectedSubjectId, setSelectedSubjectId] = React.useState<string>("");
  const [selectedSectionIds, setSelectedSectionIds] = React.useState<string[]>(
    [],
  );
  const [assignBusy, setAssignBusy] = React.useState(false);

  // Filter state
  const [filterSemesterId, setFilterSemesterId] = React.useState<string>(
    activeSemesterId || "all",
  );
  const [filterTeacherId, setFilterTeacherId] = React.useState<string>("all");
  const [filterSubjectId, setFilterSubjectId] = React.useState<string>("all");
  const [filterSectionId, setFilterSectionId] = React.useState<string>("all");

  // Delete confirmation & feedback
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(
    null,
  );
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const activeTeachers = React.useMemo(
    () => teachers.filter((t) => t.isActive),
    [teachers],
  );

  const formSubjects = React.useMemo(
    () =>
      subjects.filter((s) => s.semesterId === formSemesterId && s.isActive),
    [subjects, formSemesterId],
  );

  const formSections = React.useMemo(
    () =>
      sections.filter((s) => s.semesterId === formSemesterId && s.isActive),
    [sections, formSemesterId],
  );

  React.useEffect(() => {
    if (
      formSubjects.length > 0 &&
      !formSubjects.some((s) => s.id === selectedSubjectId)
    ) {
      setSelectedSubjectId(formSubjects[0]?.id ?? "");
    } else if (formSubjects.length === 0) {
      setSelectedSubjectId("");
    }
    setSelectedSectionIds([]);
  }, [formSemesterId, formSubjects, selectedSubjectId]);

  const filteredMappings = React.useMemo(() => {
    return mappings.filter((m) => {
      if (filterSemesterId !== "all" && m.semesterId !== filterSemesterId) {
        return false;
      }
      if (filterTeacherId !== "all" && m.teacherId !== filterTeacherId) {
        return false;
      }
      if (filterSubjectId !== "all" && m.subjectId !== filterSubjectId) {
        return false;
      }
      if (filterSectionId !== "all" && m.sectionId !== filterSectionId) {
        return false;
      }
      return true;
    });
  }, [
    mappings,
    filterSemesterId,
    filterTeacherId,
    filterSubjectId,
    filterSectionId,
  ]);

  const unmappedPairs = React.useMemo(
    () =>
      computeUnmappedSubjectSections(
        semesters,
        sections,
        subjects,
        mappings,
        filterSemesterId === "all" ? undefined : filterSemesterId,
      ),
    [semesters, sections, subjects, mappings, filterSemesterId],
  );

  function toggleFormSection(sectionId: string) {
    setSelectedSectionIds((prev) =>
      prev.includes(sectionId)
        ? prev.filter((id) => id !== sectionId)
        : [...prev, sectionId],
    );
  }

  function handlePrefillUnmapped(
    semesterId: string,
    subjectId: string,
    sectionId: string,
  ) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setFormSemesterId(semesterId);
    setSelectedSubjectId(subjectId);
    setSelectedSectionIds([sectionId]);
  }

  async function handleCreateMapping(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setAssignBusy(true);

    const res = await createTeacherMapping({
      teacherId: selectedTeacherId,
      subjectId: selectedSubjectId,
      sectionIds: selectedSectionIds,
    });

    setAssignBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Unable to create faculty mapping.");
      return;
    }

    const created = res.data?.createdCount ?? selectedSectionIds.length;
    const skipped = res.data?.skippedCount ?? 0;
    setSuccessMsg(
      skipped > 0
        ? `Mapped ${created} section(s) (${skipped} already mapped and skipped).`
        : `Successfully mapped faculty to ${created} section(s).`,
    );
    setSelectedSectionIds([]);
    router.refresh();
  }

  async function handleDeleteMapping(mappingId: string) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDeletingId(mappingId);

    const res = await deleteTeacherMapping(mappingId);

    setDeletingId(null);
    setConfirmDeleteId(null);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Unable to remove faculty mapping.");
      return;
    }

    setSuccessMsg("Faculty mapping removed.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <ErrorState title="Mapping action failed" description={errorMsg} />
      ) : null}
      {successMsg ? (
        <SuccessState title="Mapping updated" description={successMsg} />
      ) : null}

      {/* Multi-Section Assignment Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-navy" aria-hidden="true" />
            Assign Faculty to Subject &amp; Sections
          </CardTitle>
          <CardDescription>
            Map an active faculty member to a subject across one or multiple
            sections in the same semester.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {activeTeachers.length === 0 ? (
            <EmptyState
              title="No active faculty accounts available"
              description="Promote a user to the Faculty / Teacher role in the User Directory first."
            />
          ) : (
            <form onSubmit={handleCreateMapping} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="map-semester"
                    className="block text-xs font-semibold text-ink"
                  >
                    Semester
                  </label>
                  <select
                    id="map-semester"
                    value={formSemesterId}
                    onChange={(e) => setFormSemesterId(e.target.value)}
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
                    htmlFor="map-teacher"
                    className="block text-xs font-semibold text-ink"
                  >
                    Faculty Member
                  </label>
                  <select
                    id="map-teacher"
                    required
                    value={selectedTeacherId}
                    onChange={(e) => setSelectedTeacherId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                  >
                    <option value="">Select faculty...</option>
                    {activeTeachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName} ({t.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="map-subject"
                    className="block text-xs font-semibold text-ink"
                  >
                    Subject
                  </label>
                  <select
                    id="map-subject"
                    required
                    value={selectedSubjectId}
                    onChange={(e) => setSelectedSubjectId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                  >
                    {formSubjects.length === 0 ? (
                      <option value="">No active subjects in semester</option>
                    ) : (
                      formSubjects.map((subj) => (
                        <option key={subj.id} value={subj.id}>
                          {subj.code} — {subj.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">
                    Target Sections ({selectedSectionIds.length} selected)
                  </span>
                  {formSections.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedSectionIds(
                          selectedSectionIds.length === formSections.length
                            ? []
                            : formSections.map((s) => s.id),
                        )
                      }
                      className="text-xs font-semibold text-navy hover:underline cursor-pointer"
                    >
                      {selectedSectionIds.length === formSections.length
                        ? "Deselect all"
                        : "Select all sections"}
                    </button>
                  ) : null}
                </div>
                {formSections.length === 0 ? (
                  <p className="mt-2 text-xs text-muted">
                    No active sections configured for this semester.
                  </p>
                ) : (
                  <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {formSections.map((sec) => {
                      const checked = selectedSectionIds.includes(sec.id);
                      return (
                        <label
                          key={sec.id}
                          className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-subtle/50 px-3 py-2.5 text-sm font-medium text-ink hover:border-navy/40 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleFormSection(sec.id)}
                            className="h-4 w-4 rounded border-border accent-navy"
                          />
                          <span className="truncate">{sec.displayName}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={
                    !selectedTeacherId ||
                    !selectedSubjectId ||
                    selectedSectionIds.length === 0
                  }
                  isLoading={assignBusy}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Assign Mapping
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Filters & Active Mappings Table */}
      <div className="space-y-3">
        <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-card)] sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Filter mappings by semester"
            value={filterSemesterId}
            onChange={(e) => setFilterSemesterId(e.target.value)}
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
            aria-label="Filter mappings by faculty"
            value={filterTeacherId}
            onChange={(e) => setFilterTeacherId(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink focus:border-navy focus:outline-none"
          >
            <option value="all">All Faculty</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter mappings by subject"
            value={filterSubjectId}
            onChange={(e) => setFilterSubjectId(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink focus:border-navy focus:outline-none"
          >
            <option value="all">All Subjects</option>
            {subjects.map((subj) => (
              <option key={subj.id} value={subj.id}>
                {subj.code} — {subj.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter mappings by section"
            value={filterSectionId}
            onChange={(e) => setFilterSectionId(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink focus:border-navy focus:outline-none"
          >
            <option value="all">All Sections</option>
            {sections.map((sec) => (
              <option key={sec.id} value={sec.id}>
                {sec.displayName}
              </option>
            ))}
          </select>
        </div>

        {filteredMappings.length === 0 ? (
          <EmptyState
            title="No faculty mappings match these filters"
            description="Use the assignment form above to map faculty members to subjects and sections."
          />
        ) : (
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-subtle/70 text-xs font-semibold uppercase tracking-wider text-muted">
                    <th className="px-4 py-3">Faculty Member</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Section</th>
                    <th className="px-4 py-3">Semester</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredMappings.map((m) => (
                    <tr key={m.id} className="hover:bg-surface-subtle/40">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">
                          {m.teacherName}
                        </p>
                        <p className="text-xs text-muted">{m.teacherEmail}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-navy">
                            {m.subjectCode}
                          </span>
                          <span className="text-ink">{m.subjectName}</span>
                          <SubjectTypeBadge type={m.subjectType} />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="default">{m.sectionDisplayName}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">
                        {m.semesterName}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {confirmDeleteId === m.id ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="danger"
                              size="sm"
                              isLoading={deletingId === m.id}
                              onClick={() => handleDeleteMapping(m.id)}
                            >
                              Confirm Unassign
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setConfirmDeleteId(m.id)}
                          >
                            <Trash2
                              className="h-3.5 w-3.5 text-danger"
                              aria-hidden="true"
                            />
                            Unassign
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Unmapped Subject-Section Coverage Gaps */}
      {unmappedPairs.length > 0 ? (
        <Card className="border-warning/35">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-warning">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              Unmapped Subject-Section Pairs ({unmappedPairs.length})
            </CardTitle>
            <CardDescription>
              These active subject-section combinations do not yet have an
              assigned faculty member.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {unmappedPairs.slice(0, 12).map((pair) => (
                <div
                  key={`${pair.subjectId}:${pair.sectionId}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle/50 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">
                      {pair.subjectCode} • {pair.sectionDisplayName}
                    </p>
                    <p className="truncate text-[11px] text-muted">
                      {pair.subjectName}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      handlePrefillUnmapped(
                        pair.semesterId,
                        pair.subjectId,
                        pair.sectionId,
                      )
                    }
                  >
                    Assign
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

import "server-only";

import type { UserProfile } from "@/lib/auth/session";
import type {
  AssignmentRow,
  AttachmentRow,
  LabExperimentRow,
  ProgressRow,
  SectionRow,
  SemesterRow,
  SubjectRow,
  SubmissionRow,
} from "@/lib/queries/student-helpers";
import {
  assembleSectionRoster,
  assembleTeacherAssignments,
  assembleTeacherLabExperiments,
  computeTeacherOverviewStats,
  groupTeacherMappingsBySubject,
  toSectionSummary,
  toSemesterSummary,
  toSubjectSummary,
  type CourseworkTargetType,
  type RosterStudentRow,
  type SectionSummary,
  type SemesterSummary,
  type SubjectSummary,
  type TeacherAssignmentItem,
  type TeacherLabExperimentItem,
  type TeacherMappingItem,
  type TeacherOverviewStats,
  type TeacherSubjectGroup,
} from "@/lib/queries/teacher-helpers";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export * from "@/lib/queries/teacher-helpers";

export interface TeacherAcademicContext {
  profile: UserProfile;
  mappings: TeacherMappingItem[];
  subjectGroups: TeacherSubjectGroup[];
  subjects: SubjectSummary[];
  sections: SectionSummary[];
  semesters: SemesterSummary[];
}

export interface TeacherPortalDataset {
  context: TeacherAcademicContext;
  assignments: TeacherAssignmentItem[];
  labs: TeacherLabExperimentItem[];
  stats: TeacherOverviewStats;
  sectionStudentCounts: Record<string, number>;
  error: string | null;
}

export interface TeacherVerificationTargetMeta {
  id: string;
  targetType: CourseworkTargetType;
  title: string;
  experimentNumber: number | null;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  sectionId: string;
  sectionCode: string;
  sectionName: string;
  dueAt: string | null;
  maxMarks: number | null;
  isPublished: boolean;
}

export interface TeacherProgressSummary {
  totalStudents: number;
  completedCount: number;
  inProgressCount: number;
  notStartedCount: number;
  completionRate: number;
}

export interface TeacherVerificationRosterResult {
  target: TeacherVerificationTargetMeta | null;
  roster: RosterStudentRow[];
  progressSummary: TeacherProgressSummary | null;
  error: string | null;
}

/**
 * Loads the authenticated teacher's assigned `(subject_id, section_id)` mappings
 * from `teacher_subject_sections` via the user-scoped Supabase client (RLS-enforced).
 */
export async function getTeacherAcademicContext(
  profile: UserProfile,
): Promise<{ context: TeacherAcademicContext; error: string | null }> {
  const supabase = await createSupabaseServerClient();

  const { data: mappingRows, error: mappingError } = await supabase
    .from("teacher_subject_sections")
    .select("*")
    .eq("teacher_id", profile.id)
    .order("created_at", { ascending: true });

  if (mappingError) {
    return {
      context: {
        profile,
        mappings: [],
        subjectGroups: [],
        subjects: [],
        sections: [],
        semesters: [],
      },
      error: "Unable to load your assigned subjects and sections.",
    };
  }

  const rows = mappingRows ?? [];
  if (rows.length === 0) {
    return {
      context: {
        profile,
        mappings: [],
        subjectGroups: [],
        subjects: [],
        sections: [],
        semesters: [],
      },
      error: null,
    };
  }

  const subjectIds = Array.from(new Set(rows.map((r) => r.subject_id)));
  const sectionIds = Array.from(new Set(rows.map((r) => r.section_id)));

  const [subjectsRes, sectionsRes] = await Promise.all([
    supabase
      .from("subjects")
      .select("*")
      .in("id", subjectIds)
      .order("code", { ascending: true }),
    supabase
      .from("sections")
      .select("*")
      .in("id", sectionIds)
      .order("code", { ascending: true }),
  ]);

  if (subjectsRes.error || sectionsRes.error) {
    return {
      context: {
        profile,
        mappings: [],
        subjectGroups: [],
        subjects: [],
        sections: [],
        semesters: [],
      },
      error: "Unable to load subject or section metadata for your assignments.",
    };
  }

  const subjectRows: SubjectRow[] = subjectsRes.data ?? [];
  const sectionRows: SectionRow[] = sectionsRes.data ?? [];

  const semesterIds = Array.from(
    new Set([
      ...subjectRows.map((s) => s.semester_id),
      ...sectionRows.map((s) => s.semester_id),
    ]),
  );

  let semesterRows: SemesterRow[] = [];
  if (semesterIds.length > 0) {
    const { data: semestersData, error: semestersError } = await supabase
      .from("semesters")
      .select("*")
      .in("id", semesterIds)
      .order("semester_number", { ascending: false });

    if (semestersError) {
      return {
        context: {
          profile,
          mappings: [],
          subjectGroups: [],
          subjects: [],
          sections: [],
          semesters: [],
        },
        error: "Unable to load semester details.",
      };
    }
    semesterRows = semestersData ?? [];
  }

  const subjectById = new Map(subjectRows.map((s) => [s.id, s]));
  const sectionById = new Map(sectionRows.map((s) => [s.id, s]));
  const semesterById = new Map(semesterRows.map((s) => [s.id, s]));

  const mappings: TeacherMappingItem[] = [];
  for (const row of rows) {
    const subjectRow = subjectById.get(row.subject_id);
    const sectionRow = sectionById.get(row.section_id);
    if (!subjectRow || !sectionRow) continue;

    const semesterRow =
      semesterById.get(sectionRow.semester_id) ??
      semesterById.get(subjectRow.semester_id) ??
      null;

    mappings.push({
      id: row.id,
      subjectId: row.subject_id,
      sectionId: row.section_id,
      subject: toSubjectSummary(subjectRow),
      section: toSectionSummary(sectionRow),
      semester: semesterRow ? toSemesterSummary(semesterRow) : null,
    });
  }

  const subjectGroups = groupTeacherMappingsBySubject(mappings);

  return {
    context: {
      profile,
      mappings,
      subjectGroups,
      subjects: subjectRows.map(toSubjectSummary),
      sections: sectionRows.map(toSectionSummary),
      semesters: semesterRows.map(toSemesterSummary),
    },
    error: null,
  };
}

/**
 * Loads the complete faculty dataset scoped strictly to the teacher's assigned
 * `(subject_id, section_id)` pairs via the user-scoped RLS client.
 */
export async function getTeacherPortalDataset(
  profile: UserProfile,
): Promise<TeacherPortalDataset> {
  const { context, error: contextError } =
    await getTeacherAcademicContext(profile);

  if (contextError || context.mappings.length === 0) {
    return {
      context,
      assignments: [],
      labs: [],
      stats: computeTeacherOverviewStats({
        mappings: context.mappings,
        assignments: [],
        labs: [],
        totalStudentsAcrossSections: 0,
      }),
      sectionStudentCounts: {},
      error: contextError,
    };
  }

  const supabase = await createSupabaseServerClient();
  const assignedSectionIds = Array.from(
    new Set(context.mappings.map((m) => m.sectionId)),
  );
  const assignedSubjectIds = Array.from(
    new Set(context.mappings.map((m) => m.subjectId)),
  );
  const assignedPairKeys = new Set(
    context.mappings.map((m) => `${m.subjectId}:${m.sectionId}`),
  );

  const [
    subjectsRes,
    sectionsRes,
    assignmentsRes,
    labsRes,
    attachmentsRes,
    studentsRes,
  ] = await Promise.all([
    supabase.from("subjects").select("*").in("id", assignedSubjectIds),
    supabase.from("sections").select("*").in("id", assignedSectionIds),
    supabase
      .from("assignments")
      .select("*")
      .in("section_id", assignedSectionIds)
      .in("subject_id", assignedSubjectIds)
      .order("created_at", { ascending: false }),
    supabase
      .from("lab_experiments")
      .select("*")
      .in("section_id", assignedSectionIds)
      .in("subject_id", assignedSubjectIds)
      .order("experiment_number", { ascending: true }),
    supabase
      .from("attachments")
      .select("*")
      .in("section_id", assignedSectionIds)
      .in("subject_id", assignedSubjectIds)
      .order("created_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("id, section_id")
      .eq("role", "student")
      .eq("is_active", true)
      .in("section_id", assignedSectionIds),
  ]);

  const firstError =
    subjectsRes.error ??
    sectionsRes.error ??
    assignmentsRes.error ??
    labsRes.error ??
    attachmentsRes.error ??
    studentsRes.error;

  if (firstError) {
    return {
      context,
      assignments: [],
      labs: [],
      stats: computeTeacherOverviewStats({
        mappings: context.mappings,
        assignments: [],
        labs: [],
        totalStudentsAcrossSections: 0,
      }),
      sectionStudentCounts: {},
      error:
        "We could not load your faculty workspace data right now. Please refresh and try again.",
    };
  }

  const subjectRows: SubjectRow[] = subjectsRes.data ?? [];
  const sectionRows: SectionRow[] = sectionsRes.data ?? [];
  const assignmentRows: AssignmentRow[] = (assignmentsRes.data ?? []).filter(
    (row) => assignedPairKeys.has(`${row.subject_id}:${row.section_id}`),
  );
  const labRows: LabExperimentRow[] = (labsRes.data ?? []).filter((row) =>
    assignedPairKeys.has(`${row.subject_id}:${row.section_id}`),
  );
  const attachmentRows: AttachmentRow[] = (attachmentsRes.data ?? []).filter(
    (row) => assignedPairKeys.has(`${row.subject_id}:${row.section_id}`),
  );

  const studentsBySection = new Map<string, string[]>();
  const uniqueStudentIds = new Set<string>();
  for (const s of studentsRes.data ?? []) {
    if (!s.section_id) continue;
    uniqueStudentIds.add(s.id);
    const list = studentsBySection.get(s.section_id) ?? [];
    list.push(s.id);
    studentsBySection.set(s.section_id, list);
  }

  const sectionStudentCounts: Record<string, number> = {};
  for (const sectionId of assignedSectionIds) {
    sectionStudentCounts[sectionId] =
      studentsBySection.get(sectionId)?.length ?? 0;
  }

  const assignmentIds = assignmentRows.map((a) => a.id);
  const labIds = labRows.map((l) => l.id);

  const [assignmentSubsRes, labSubsRes] = await Promise.all([
    assignmentIds.length > 0
      ? supabase
          .from("submissions")
          .select("*")
          .in("assignment_id", assignmentIds)
      : Promise.resolve({ data: [] as SubmissionRow[], error: null }),
    labIds.length > 0
      ? supabase
          .from("submissions")
          .select("*")
          .in("lab_experiment_id", labIds)
      : Promise.resolve({ data: [] as SubmissionRow[], error: null }),
  ]);

  if (assignmentSubsRes.error || labSubsRes.error) {
    return {
      context,
      assignments: [],
      labs: [],
      stats: computeTeacherOverviewStats({
        mappings: context.mappings,
        assignments: [],
        labs: [],
        totalStudentsAcrossSections: uniqueStudentIds.size,
      }),
      sectionStudentCounts,
      error: "Unable to load submission verification statistics.",
    };
  }

  const allSubmissions: SubmissionRow[] = [
    ...(assignmentSubsRes.data ?? []),
    ...(labSubsRes.data ?? []),
  ];

  const assignments = assembleTeacherAssignments({
    assignments: assignmentRows,
    subjects: subjectRows,
    sections: sectionRows,
    attachments: attachmentRows,
    submissions: allSubmissions,
    studentsBySection,
  });

  const labs = assembleTeacherLabExperiments({
    labs: labRows,
    subjects: subjectRows,
    sections: sectionRows,
    attachments: attachmentRows,
    submissions: allSubmissions,
    studentsBySection,
  });

  const stats = computeTeacherOverviewStats({
    mappings: context.mappings,
    assignments,
    labs,
    totalStudentsAcrossSections: uniqueStudentIds.size,
  });

  return {
    context,
    assignments,
    labs,
    stats,
    sectionStudentCounts,
    error: null,
  };
}

/**
 * Loads the full student roster and each student's `submissions` row (plus
 * optional `student_task_progress` summary if readable) for a selected
 * assignment or lab experiment belonging to the teacher.
 */
export async function getTeacherVerificationRoster(
  profile: UserProfile,
  params: {
    targetType: CourseworkTargetType;
    targetId: string;
  },
): Promise<TeacherVerificationRosterResult> {
  const supabase = await createSupabaseServerClient();

  let subjectId: string;
  let sectionId: string;
  let title: string;
  let experimentNumber: number | null = null;
  let dueAt: string | null = null;
  let maxMarks: number | null = null;
  let isPublished = false;

  if (params.targetType === "assignment") {
    const { data: row, error } = await supabase
      .from("assignments")
      .select("*")
      .eq("id", params.targetId)
      .maybeSingle();

    if (error || !row) {
      return {
        target: null,
        roster: [],
        progressSummary: null,
        error: "Assignment not found or you are not assigned to this section.",
      };
    }

    subjectId = row.subject_id;
    sectionId = row.section_id;
    title = row.title;
    dueAt = row.due_at;
    maxMarks = row.max_marks;
    isPublished = row.is_published;
  } else {
    const { data: row, error } = await supabase
      .from("lab_experiments")
      .select("*")
      .eq("id", params.targetId)
      .maybeSingle();

    if (error || !row) {
      return {
        target: null,
        roster: [],
        progressSummary: null,
        error:
          "Lab experiment not found or you are not assigned to this section.",
      };
    }

    subjectId = row.subject_id;
    sectionId = row.section_id;
    title = row.title;
    experimentNumber = row.experiment_number;
    dueAt = row.due_at;
    maxMarks = row.max_marks;
    isPublished = row.is_published;
  }

  // Explicit mapping check in addition to PostgreSQL RLS
  if (profile.role === "teacher") {
    const { data: mapping } = await supabase
      .from("teacher_subject_sections")
      .select("id")
      .eq("teacher_id", profile.id)
      .eq("subject_id", subjectId)
      .eq("section_id", sectionId)
      .maybeSingle();

    if (!mapping) {
      return {
        target: null,
        roster: [],
        progressSummary: null,
        error: "You are not assigned to grade this subject and section.",
      };
    }
  }

  const targetColumn =
    params.targetType === "assignment" ? "assignment_id" : "lab_experiment_id";

  const [subjectRes, sectionRes, studentsRes, submissionsRes, progressRes] =
    await Promise.all([
      supabase.from("subjects").select("*").eq("id", subjectId).maybeSingle(),
      supabase.from("sections").select("*").eq("id", sectionId).maybeSingle(),
      supabase
        .from("profiles")
        .select("id, full_name, email, roll_number, section_id")
        .eq("role", "student")
        .eq("is_active", true)
        .eq("section_id", sectionId)
        .order("roll_number", { ascending: true, nullsFirst: false })
        .order("full_name", { ascending: true }),
      supabase
        .from("submissions")
        .select("*")
        .eq(targetColumn, params.targetId),
      // Privacy-preserving aggregate completion counts (never exposes individual notes/statuses)
      supabase.rpc("get_teacher_progress_summary", {
        p_target_type: params.targetType,
        p_target_id: params.targetId,
      }),
    ]);

  if (studentsRes.error || submissionsRes.error) {
    return {
      target: null,
      roster: [],
      progressSummary: null,
      error: "Unable to load the student roster or submissions right now.",
    };
  }

  // Keep per-student personal checklists strictly private (empty array for teacher roster rows).
  const progressRows: ProgressRow[] = [];

  const summaryRow = !progressRes.error ? progressRes.data?.[0] : undefined;
  const progressSummary: TeacherProgressSummary | null = summaryRow
    ? {
        totalStudents: Number(summaryRow.total_students ?? 0),
        completedCount: Number(summaryRow.completed_count ?? 0),
        inProgressCount: Number(summaryRow.in_progress_count ?? 0),
        notStartedCount: Number(summaryRow.not_started_count ?? 0),
        completionRate: Number(summaryRow.completion_rate ?? 0),
      }
    : null;

  const roster = assembleSectionRoster({
    students: studentsRes.data ?? [],
    submissions: submissionsRes.data ?? [],
    progressRows,
  });

  const target: TeacherVerificationTargetMeta = {
    id: params.targetId,
    targetType: params.targetType,
    title,
    experimentNumber,
    subjectId,
    subjectCode: subjectRes.data?.code ?? "SUBJ",
    subjectName: subjectRes.data?.name ?? "Subject",
    sectionId,
    sectionCode: sectionRes.data?.code ?? "SEC",
    sectionName: sectionRes.data?.display_name ?? "Section",
    dueAt,
    maxMarks,
    isPublished,
  };

  return { target, roster, progressSummary, error: null };
}

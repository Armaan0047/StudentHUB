import "server-only";

import type { UserProfile } from "@/lib/auth/session";
import {
  assembleConsolidatedSubmissions,
  assembleStudentAssignments,
  assembleStudentLabExperiments,
  computeCompletionSummary,
  getUpcomingDeadlines,
  type CompletionSummary,
  type ConsolidatedSubmissionItem,
  type SectionSummary,
  type SemesterSummary,
  type StudentAssignmentItem,
  type StudentLabExperimentItem,
  type SubjectRow,
  type SubjectSummary,
  type UpcomingDeadlineItem,
} from "@/lib/queries/student-helpers";
import type {
  ProgressStatus,
  SubmissionStatus,
} from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export * from "@/lib/queries/student-helpers";

export interface StudentAcademicContext {
  profile: UserProfile;
  section: SectionSummary | null;
  semester: SemesterSummary | null;
  subjects: SubjectSummary[];
}

export interface StudentPortalDataset {
  context: StudentAcademicContext;
  assignments: StudentAssignmentItem[];
  labs: StudentLabExperimentItem[];
  submissions: ConsolidatedSubmissionItem[];
  completion: CompletionSummary;
  upcomingDeadlines: UpcomingDeadlineItem[];
  recentVerifiedSubmissions: ConsolidatedSubmissionItem[];
  error: string | null;
}

export interface StudentCourseworkFilter {
  subjectId?: string;
  progressStatus?: ProgressStatus | "all";
  submissionStatus?: SubmissionStatus | "all";
}

function toSubjectSummary(row: SubjectRow): SubjectSummary {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    subjectType: row.subject_type,
    credits: row.credits,
  };
}

/**
 * Loads the student's assigned section, active semester, and semester subjects
 * strictly through the user-scoped Supabase client (enforcing RLS).
 */
export async function getStudentAcademicContext(
  profile: UserProfile,
): Promise<{ context: StudentAcademicContext; error: string | null }> {
  const supabase = await createSupabaseServerClient();

  let section: SectionSummary | null = null;
  let semester: SemesterSummary | null = null;

  if (profile.section_id) {
    const { data: sectionRow, error: sectionError } = await supabase
      .from("sections")
      .select("*")
      .eq("id", profile.section_id)
      .maybeSingle();

    if (sectionError) {
      return {
        context: { profile, section: null, semester: null, subjects: [] },
        error: "Unable to load your assigned section details.",
      };
    }

    if (sectionRow) {
      section = {
        id: sectionRow.id,
        code: sectionRow.code,
        branch: sectionRow.branch,
        displayName: sectionRow.display_name,
        semesterId: sectionRow.semester_id,
      };

      const { data: semesterRow, error: semesterError } = await supabase
        .from("semesters")
        .select("*")
        .eq("id", sectionRow.semester_id)
        .maybeSingle();

      if (semesterError) {
        return {
          context: { profile, section, semester: null, subjects: [] },
          error: "Unable to load semester details.",
        };
      }

      if (semesterRow) {
        semester = {
          id: semesterRow.id,
          academicYear: semesterRow.academic_year,
          yearOfStudy: semesterRow.year_of_study,
          semesterNumber: semesterRow.semester_number,
          name: semesterRow.name,
          isActive: semesterRow.is_active,
        };
      }
    }
  } else {
    // Fallback to active semester so the student can still see semester info
    const { data: activeSemester } = await supabase
      .from("semesters")
      .select("*")
      .eq("is_active", true)
      .order("semester_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (activeSemester) {
      semester = {
        id: activeSemester.id,
        academicYear: activeSemester.academic_year,
        yearOfStudy: activeSemester.year_of_study,
        semesterNumber: activeSemester.semester_number,
        name: activeSemester.name,
        isActive: activeSemester.is_active,
      };
    }
  }

  let subjects: SubjectSummary[] = [];
  if (semester) {
    const { data: subjectRows, error: subjectsError } = await supabase
      .from("subjects")
      .select("*")
      .eq("semester_id", semester.id)
      .eq("is_active", true)
      .order("code", { ascending: true });

    if (subjectsError) {
      return {
        context: { profile, section, semester, subjects: [] },
        error: "Unable to load subjects for your active semester.",
      };
    }

    subjects = (subjectRows ?? []).map(toSubjectSummary);
  }

  return {
    context: { profile, section, semester, subjects },
    error: null,
  };
}

/**
 * Loads the complete section-scoped dataset for the Student Portal.
 * All queries execute with the authenticated student's session so PostgreSQL RLS
 * enforces section isolation, published-only visibility, and read-only submissions.
 */
export async function getStudentPortalDataset(
  profile: UserProfile,
): Promise<StudentPortalDataset> {
  const { context, error: contextError } =
    await getStudentAcademicContext(profile);

  if (contextError || !context.section) {
    return {
      context,
      assignments: [],
      labs: [],
      submissions: [],
      completion: computeCompletionSummary([], []),
      upcomingDeadlines: [],
      recentVerifiedSubmissions: [],
      error: contextError,
    };
  }

  const supabase = await createSupabaseServerClient();
  const sectionId = context.section.id;
  const semesterId = context.semester?.id ?? null;

  const [
    subjectsRes,
    assignmentsRes,
    labsRes,
    attachmentsRes,
    progressRes,
    submissionsRes,
  ] = await Promise.all([
    semesterId
      ? supabase
          .from("subjects")
          .select("*")
          .eq("semester_id", semesterId)
          .eq("is_active", true)
          .order("code", { ascending: true })
      : Promise.resolve({ data: [] as SubjectRow[], error: null }),
    supabase
      .from("assignments")
      .select("*")
      .eq("section_id", sectionId)
      .eq("is_published", true)
      .order("due_at", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("lab_experiments")
      .select("*")
      .eq("section_id", sectionId)
      .eq("is_published", true)
      .order("experiment_number", { ascending: true }),
    supabase
      .from("attachments")
      .select("*")
      .eq("section_id", sectionId)
      .order("created_at", { ascending: false }),
    supabase
      .from("student_task_progress")
      .select("*")
      .eq("student_id", profile.id),
    supabase.from("submissions").select("*").eq("student_id", profile.id),
  ]);

  const firstError =
    subjectsRes.error ??
    assignmentsRes.error ??
    labsRes.error ??
    attachmentsRes.error ??
    progressRes.error ??
    submissionsRes.error;

  if (firstError) {
    return {
      context,
      assignments: [],
      labs: [],
      submissions: [],
      completion: computeCompletionSummary([], []),
      upcomingDeadlines: [],
      recentVerifiedSubmissions: [],
      error:
        "We could not load your coursework right now. Please refresh or try again shortly.",
    };
  }

  const subjectRows = subjectsRes.data ?? [];
  const assignmentRows = assignmentsRes.data ?? [];
  const labRows = labsRes.data ?? [];
  const attachmentRows = attachmentsRes.data ?? [];
  const progressRows = progressRes.data ?? [];
  const submissionRows = submissionsRes.data ?? [];

  const assignments = assembleStudentAssignments({
    assignments: assignmentRows,
    subjects: subjectRows,
    attachments: attachmentRows,
    progressRows,
    submissions: submissionRows,
  });

  const labs = assembleStudentLabExperiments({
    labs: labRows,
    subjects: subjectRows,
    attachments: attachmentRows,
    progressRows,
    submissions: submissionRows,
  });

  const submissions = assembleConsolidatedSubmissions(assignments, labs);
  const completion = computeCompletionSummary(assignments, labs);
  const upcomingDeadlines = getUpcomingDeadlines(assignments, labs, 6);
  const recentVerifiedSubmissions = submissions
    .filter(
      (item) =>
        item.submissionStatus === "verified" ||
        item.submissionStatus === "needs_revision" ||
        item.submissionStatus === "rejected" ||
        item.facultyRemarks !== null,
    )
    .slice(0, 5);

  return {
    context,
    assignments,
    labs,
    submissions,
    completion,
    upcomingDeadlines,
    recentVerifiedSubmissions,
    error: null,
  };
}

export async function getStudentAssignments(
  profile: UserProfile,
  filter?: StudentCourseworkFilter,
): Promise<{
  context: StudentAcademicContext;
  assignments: StudentAssignmentItem[];
  error: string | null;
}> {
  const dataset = await getStudentPortalDataset(profile);
  let filtered = dataset.assignments;

  if (filter?.subjectId && filter.subjectId !== "all") {
    filtered = filtered.filter((item) => item.subjectId === filter.subjectId);
  }
  if (filter?.progressStatus && filter.progressStatus !== "all") {
    filtered = filtered.filter(
      (item) => item.progress.status === filter.progressStatus,
    );
  }
  if (filter?.submissionStatus && filter.submissionStatus !== "all") {
    filtered = filtered.filter(
      (item) =>
        (item.submission?.status ?? "pending") === filter.submissionStatus,
    );
  }

  return {
    context: dataset.context,
    assignments: filtered,
    error: dataset.error,
  };
}

export async function getStudentLabExperiments(
  profile: UserProfile,
  filter?: StudentCourseworkFilter,
): Promise<{
  context: StudentAcademicContext;
  labs: StudentLabExperimentItem[];
  error: string | null;
}> {
  const dataset = await getStudentPortalDataset(profile);
  let filtered = dataset.labs;

  if (filter?.subjectId && filter.subjectId !== "all") {
    filtered = filtered.filter((item) => item.subjectId === filter.subjectId);
  }
  if (filter?.progressStatus && filter.progressStatus !== "all") {
    filtered = filtered.filter(
      (item) => item.progress.status === filter.progressStatus,
    );
  }
  if (filter?.submissionStatus && filter.submissionStatus !== "all") {
    filtered = filtered.filter(
      (item) =>
        (item.submission?.status ?? "pending") === filter.submissionStatus,
    );
  }

  return {
    context: dataset.context,
    labs: filtered,
    error: dataset.error,
  };
}

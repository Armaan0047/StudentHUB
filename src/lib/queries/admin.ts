import "server-only";

import {
  assembleAdminMappings,
  assembleAdminSections,
  assembleAdminSemesters,
  assembleAdminSubjects,
  assembleAdminUsers,
  computeAdminCourseworkAnalytics,
  computeAdminOverviewKpis,
  computeUnmappedSubjectSections,
  type AdminCourseworkAnalytics,
  type AdminMappingItem,
  type AdminOverviewKpis,
  type AdminSectionItem,
  type AdminSemesterItem,
  type AdminSubjectItem,
  type AdminUserItem,
  type UnmappedSubjectSection,
} from "@/lib/queries/admin-helpers";
import type {
  AssignmentRow,
  LabExperimentRow,
  SectionRow,
  SemesterRow,
  SubjectRow,
  SubmissionRow,
} from "@/lib/queries/student-helpers";
import type {
  ProfileRow,
  TeacherMappingRow,
} from "@/lib/queries/teacher-helpers";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export * from "@/lib/queries/admin-helpers";

export interface AdminPortalDataset {
  semesters: AdminSemesterItem[];
  sections: AdminSectionItem[];
  subjects: AdminSubjectItem[];
  users: AdminUserItem[];
  mappings: AdminMappingItem[];
  unmappedSubjectSections: UnmappedSubjectSection[];
  kpis: AdminOverviewKpis;
  analytics: AdminCourseworkAnalytics;
  error: string | null;
}

export interface AdminShellSummary {
  activeSemesterName: string | null;
  activeAcademicYear: string | null;
}

/**
 * Lightweight active-semester summary for the AdminLayout shell header.
 * Enforces RLS via the authenticated admin session.
 */
export async function getAdminShellSummary(): Promise<AdminShellSummary> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("semesters")
    .select("name, academic_year")
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  return {
    activeSemesterName: data?.name ?? null,
    activeAcademicYear: data?.academic_year ?? null,
  };
}

/**
 * Loads the full institutional admin dataset using the user-scoped Supabase client
 * (strictly RLS-enforced for active `admin` accounts with `@poornima.org` sessions).
 */
export async function getAdminPortalDataset(): Promise<AdminPortalDataset> {
  const supabase = await createSupabaseServerClient();

  const [
    semRes,
    secRes,
    subjRes,
    profRes,
    mapRes,
    assignmentsRes,
    labsRes,
    submissionsRes,
  ] = await Promise.all([
    supabase
      .from("semesters")
      .select("*")
      .order("academic_year", { ascending: false })
      .order("semester_number", { ascending: false }),
    supabase
      .from("sections")
      .select("*")
      .order("code", { ascending: true }),
    supabase
      .from("subjects")
      .select("*")
      .order("code", { ascending: true }),
    supabase
      .from("profiles")
      .select("*")
      .order("full_name", { ascending: true }),
    supabase
      .from("teacher_subject_sections")
      .select("*")
      .order("created_at", { ascending: true }),
    supabase.from("assignments").select("*"),
    supabase.from("lab_experiments").select("*"),
    supabase.from("submissions").select("*"),
  ]);

  const firstError =
    semRes.error ||
    secRes.error ||
    subjRes.error ||
    profRes.error ||
    mapRes.error;

  if (firstError) {
    const emptySemesters: AdminSemesterItem[] = [];
    const emptySections: AdminSectionItem[] = [];
    const emptySubjects: AdminSubjectItem[] = [];
    const emptyUsers: AdminUserItem[] = [];
    const emptyMappings: AdminMappingItem[] = [];
    const emptyUnmapped: UnmappedSubjectSection[] = [];

    return {
      semesters: emptySemesters,
      sections: emptySections,
      subjects: emptySubjects,
      users: emptyUsers,
      mappings: emptyMappings,
      unmappedSubjectSections: emptyUnmapped,
      kpis: computeAdminOverviewKpis(
        emptySemesters,
        emptySections,
        emptySubjects,
        emptyUsers,
        emptyMappings,
        emptyUnmapped,
      ),
      analytics: computeAdminCourseworkAnalytics({
        sections: emptySections,
        activeSemesterId: null,
        assignments: [],
        labs: [],
        submissions: [],
      }),
      error:
        "Unable to load institutional academic data. Please check your permissions and try again.",
    };
  }

  const semesterRows: SemesterRow[] = semRes.data ?? [];
  const sectionRows: SectionRow[] = secRes.data ?? [];
  const subjectRows: SubjectRow[] = subjRes.data ?? [];
  const profileRows: ProfileRow[] = profRes.data ?? [];
  const mappingRows: TeacherMappingRow[] = mapRes.data ?? [];
  const assignmentRows: AssignmentRow[] = assignmentsRes.error
    ? []
    : (assignmentsRes.data ?? []);
  const labRows: LabExperimentRow[] = labsRes.error ? [] : (labsRes.data ?? []);
  const submissionRows: SubmissionRow[] = submissionsRes.error
    ? []
    : (submissionsRes.data ?? []);

  const semesters = assembleAdminSemesters(
    semesterRows,
    sectionRows,
    subjectRows,
  );
  const sections = assembleAdminSections(
    sectionRows,
    semesterRows,
    profileRows,
  );
  const subjects = assembleAdminSubjects(
    subjectRows,
    semesterRows,
    mappingRows,
  );
  const users = assembleAdminUsers(
    profileRows,
    sectionRows,
    semesterRows,
    mappingRows,
  );
  const mappings = assembleAdminMappings(
    mappingRows,
    profileRows,
    subjectRows,
    sectionRows,
    semesterRows,
  );
  const unmappedSubjectSections = computeUnmappedSubjectSections(
    semesters,
    sections,
    subjects,
    mappings,
  );
  const kpis = computeAdminOverviewKpis(
    semesters,
    sections,
    subjects,
    users,
    mappings,
    unmappedSubjectSections,
  );
  const analytics = computeAdminCourseworkAnalytics({
    sections,
    activeSemesterId: kpis.activeSemester?.id ?? null,
    assignments: assignmentRows,
    labs: labRows,
    submissions: submissionRows,
  });

  return {
    semesters,
    sections,
    subjects,
    users,
    mappings,
    unmappedSubjectSections,
    kpis,
    analytics,
    error: null,
  };
}

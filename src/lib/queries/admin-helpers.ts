import { isAppRole, type AppRole } from "@/lib/auth/roles";
import {
  categorizeDeadline,
  isValidUuid,
  type AssignmentRow,
  type LabExperimentRow,
  type SectionRow,
  type SemesterRow,
  type SubjectRow,
  type SubmissionRow,
} from "@/lib/queries/student-helpers";
import type {
  ProfileRow,
  TeacherMappingRow,
} from "@/lib/queries/teacher-helpers";
import type { SubjectType } from "@/lib/supabase/database.types";

export { isValidUuid };

export const VALID_SUBJECT_TYPES: readonly SubjectType[] = [
  "theory",
  "lab",
  "both",
] as const;

export const VALID_ROLES: readonly AppRole[] = [
  "student",
  "teacher",
  "admin",
] as const;

export const ACADEMIC_YEAR_PATTERN = /^[0-9]{4}-[0-9]{2}$/;
export const MAX_SEMESTER_NAME_LENGTH = 120;
export const MAX_SECTION_CODE_LENGTH = 10;
export const MAX_SECTION_BRANCH_LENGTH = 30;
export const MAX_SECTION_DISPLAY_NAME_LENGTH = 80;
export const MIN_SUBJECT_CODE_LENGTH = 2;
export const MAX_SUBJECT_CODE_LENGTH = 20;
export const MAX_SUBJECT_NAME_LENGTH = 160;
export const MIN_ROLL_NUMBER_LENGTH = 4;
export const MAX_ROLL_NUMBER_LENGTH = 32;
export const MAX_DEPARTMENT_LENGTH = 120;
export const MAX_BULK_SECTION_STUDENTS = 200;
export const MAX_MAPPING_SECTIONS_PER_ACTION = 50;

const VALID_SUBJECT_TYPE_SET: ReadonlySet<string> = new Set(VALID_SUBJECT_TYPES);

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

// ---------------------------------------------------------------------------
// View Models
// ---------------------------------------------------------------------------

export interface AdminSemesterItem {
  id: string;
  academicYear: string;
  yearOfStudy: number;
  semesterNumber: number;
  name: string;
  isActive: boolean;
  sectionCount: number;
  subjectCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSectionItem {
  id: string;
  semesterId: string;
  semesterName: string;
  academicYear: string;
  semesterIsActive: boolean;
  code: string;
  branch: string;
  displayName: string;
  isActive: boolean;
  studentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSubjectItem {
  id: string;
  semesterId: string;
  semesterName: string;
  academicYear: string;
  semesterIsActive: boolean;
  code: string;
  name: string;
  subjectType: SubjectType;
  credits: number;
  isActive: boolean;
  mappingCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUserItem {
  id: string;
  email: string;
  fullName: string;
  role: AppRole;
  rollNumber: string | null;
  sectionId: string | null;
  sectionDisplayName: string | null;
  sectionSemesterName: string | null;
  department: string;
  isActive: boolean;
  mappingCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminMappingItem {
  id: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  teacherIsActive: boolean;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  subjectType: SubjectType;
  sectionId: string;
  sectionCode: string;
  sectionDisplayName: string;
  semesterId: string;
  semesterName: string;
  academicYear: string;
  createdAt: string;
}

export interface UnmappedSubjectSection {
  semesterId: string;
  semesterName: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  subjectType: SubjectType;
  sectionId: string;
  sectionCode: string;
  sectionDisplayName: string;
}

export interface AdminOverviewKpis {
  activeSemester: AdminSemesterItem | null;
  totalSemesters: number;
  totalSections: number;
  activeSemesterSections: number;
  totalSubjects: number;
  activeSemesterSubjects: number;
  activeStudents: number;
  inactiveStudents: number;
  unassignedStudents: number;
  activeTeachers: number;
  activeAdmins: number;
  totalUsers: number;
  totalMappings: number;
  unmappedSubjectSectionsCount: number;
}

// ---------------------------------------------------------------------------
// Input Types
// ---------------------------------------------------------------------------

export interface SemesterInput {
  academicYear: string;
  yearOfStudy?: number;
  semesterNumber: number;
  name: string;
  isActive?: boolean;
}

export interface UpdateSemesterInput extends SemesterInput {
  id: string;
}

export interface ValidatedSemesterInput {
  academicYear: string;
  yearOfStudy: number;
  semesterNumber: number;
  name: string;
  isActive: boolean;
}

export interface SectionInput {
  semesterId: string;
  code: string;
  branch: string;
  displayName: string;
  isActive?: boolean;
}

export interface UpdateSectionInput extends SectionInput {
  id: string;
}

export interface ValidatedSectionInput {
  semesterId: string;
  code: string;
  branch: string;
  displayName: string;
  isActive: boolean;
}

export interface SubjectInput {
  semesterId: string;
  code: string;
  name: string;
  subjectType: SubjectType;
  credits?: number;
  isActive?: boolean;
}

export interface UpdateSubjectInput extends SubjectInput {
  id: string;
}

export interface ValidatedSubjectInput {
  semesterId: string;
  code: string;
  name: string;
  subjectType: SubjectType;
  credits: number;
  isActive: boolean;
}

export interface UpdateUserProfileInput {
  userId: string;
  role: AppRole;
  sectionId: string | null;
  rollNumber: string | null;
  department: string;
  isActive: boolean;
}

export interface ValidatedUpdateUserProfileInput {
  userId: string;
  role: AppRole;
  sectionId: string | null;
  rollNumber: string | null;
  department: string;
  isActive: boolean;
}

export interface BulkAssignStudentSectionInput {
  studentIds: string[];
  sectionId: string | null;
}

export interface ValidatedBulkAssignStudentSectionInput {
  studentIds: string[];
  sectionId: string | null;
}

export interface CreateTeacherMappingInput {
  teacherId: string;
  subjectId: string;
  sectionIds: string[];
}

export interface ValidatedCreateTeacherMappingInput {
  teacherId: string;
  subjectId: string;
  sectionIds: string[];
}

// ---------------------------------------------------------------------------
// Validation Helpers
// ---------------------------------------------------------------------------

export function isValidSubjectType(value: unknown): value is SubjectType {
  return typeof value === "string" && VALID_SUBJECT_TYPE_SET.has(value);
}

export function deriveYearOfStudy(semesterNumber: number): number {
  return Math.ceil(semesterNumber / 2);
}

export function validateSemesterInput(
  input: SemesterInput,
): ValidationResult<ValidatedSemesterInput> {
  const academicYear = (input.academicYear ?? "").trim();
  if (!ACADEMIC_YEAR_PATTERN.test(academicYear)) {
    return {
      ok: false,
      error: "Academic year must follow YYYY-YY format (for example, 2025-26).",
    };
  }

  const startYear = Number(academicYear.slice(0, 4));
  const endShort = Number(academicYear.slice(5, 7));
  if ((startYear + 1) % 100 !== endShort) {
    return {
      ok: false,
      error: "Academic year must span consecutive years (for example, 2025-26).",
    };
  }

  if (
    typeof input.semesterNumber !== "number" ||
    !Number.isInteger(input.semesterNumber) ||
    input.semesterNumber < 1 ||
    input.semesterNumber > 8
  ) {
    return {
      ok: false,
      error: "Semester number must be a whole number between 1 and 8.",
    };
  }

  const yearOfStudy =
    input.yearOfStudy !== undefined
      ? input.yearOfStudy
      : deriveYearOfStudy(input.semesterNumber);

  if (
    typeof yearOfStudy !== "number" ||
    !Number.isInteger(yearOfStudy) ||
    yearOfStudy < 1 ||
    yearOfStudy > 4
  ) {
    return {
      ok: false,
      error: "Year of study must be a whole number between 1 and 4.",
    };
  }

  const name = (input.name ?? "").trim();
  if (name.length < 3 || name.length > MAX_SEMESTER_NAME_LENGTH) {
    return {
      ok: false,
      error: `Semester name must be between 3 and ${MAX_SEMESTER_NAME_LENGTH} characters.`,
    };
  }

  return {
    ok: true,
    data: {
      academicYear,
      yearOfStudy,
      semesterNumber: input.semesterNumber,
      name,
      isActive: Boolean(input.isActive),
    },
  };
}

export function validateUpdateSemesterInput(
  input: UpdateSemesterInput,
): ValidationResult<ValidatedSemesterInput & { id: string }> {
  if (!isValidUuid(input.id)) {
    return { ok: false, error: "Invalid semester identifier." };
  }
  const base = validateSemesterInput(input);
  if (!base.ok) return base;
  return { ok: true, data: { ...base.data, id: input.id } };
}

export function validateSectionInput(
  input: SectionInput,
): ValidationResult<ValidatedSectionInput> {
  if (!isValidUuid(input.semesterId)) {
    return { ok: false, error: "Please select a valid semester." };
  }

  const code = (input.code ?? "").trim().toUpperCase();
  if (code.length < 1 || code.length > MAX_SECTION_CODE_LENGTH) {
    return {
      ok: false,
      error: `Section code must be between 1 and ${MAX_SECTION_CODE_LENGTH} characters.`,
    };
  }

  const branch = (input.branch ?? "").trim();
  if (branch.length < 1 || branch.length > MAX_SECTION_BRANCH_LENGTH) {
    return {
      ok: false,
      error: `Branch must be between 1 and ${MAX_SECTION_BRANCH_LENGTH} characters.`,
    };
  }

  const displayName = (input.displayName ?? "").trim();
  if (
    displayName.length < 2 ||
    displayName.length > MAX_SECTION_DISPLAY_NAME_LENGTH
  ) {
    return {
      ok: false,
      error: `Display name must be between 2 and ${MAX_SECTION_DISPLAY_NAME_LENGTH} characters.`,
    };
  }

  return {
    ok: true,
    data: {
      semesterId: input.semesterId,
      code,
      branch,
      displayName,
      isActive: input.isActive !== undefined ? Boolean(input.isActive) : true,
    },
  };
}

export function validateUpdateSectionInput(
  input: UpdateSectionInput,
): ValidationResult<ValidatedSectionInput & { id: string }> {
  if (!isValidUuid(input.id)) {
    return { ok: false, error: "Invalid section identifier." };
  }
  const base = validateSectionInput(input);
  if (!base.ok) return base;
  return { ok: true, data: { ...base.data, id: input.id } };
}

export function validateSubjectInput(
  input: SubjectInput,
): ValidationResult<ValidatedSubjectInput> {
  if (!isValidUuid(input.semesterId)) {
    return { ok: false, error: "Please select a valid semester." };
  }

  const code = (input.code ?? "").trim().toUpperCase();
  if (
    code.length < MIN_SUBJECT_CODE_LENGTH ||
    code.length > MAX_SUBJECT_CODE_LENGTH
  ) {
    return {
      ok: false,
      error: `Subject code must be between ${MIN_SUBJECT_CODE_LENGTH} and ${MAX_SUBJECT_CODE_LENGTH} characters.`,
    };
  }

  const name = (input.name ?? "").trim();
  if (name.length < 2 || name.length > MAX_SUBJECT_NAME_LENGTH) {
    return {
      ok: false,
      error: `Subject name must be between 2 and ${MAX_SUBJECT_NAME_LENGTH} characters.`,
    };
  }

  if (!isValidSubjectType(input.subjectType)) {
    return {
      ok: false,
      error: "Subject component must be theory, lab, or both.",
    };
  }

  const credits = input.credits !== undefined ? input.credits : 3;
  if (
    typeof credits !== "number" ||
    !Number.isFinite(credits) ||
    credits < 0 ||
    credits > 10
  ) {
    return {
      ok: false,
      error: "Credits must be a number between 0 and 10.",
    };
  }

  return {
    ok: true,
    data: {
      semesterId: input.semesterId,
      code,
      name,
      subjectType: input.subjectType,
      credits: Math.round(credits * 10) / 10,
      isActive: input.isActive !== undefined ? Boolean(input.isActive) : true,
    },
  };
}

export function validateUpdateSubjectInput(
  input: UpdateSubjectInput,
): ValidationResult<ValidatedSubjectInput & { id: string }> {
  if (!isValidUuid(input.id)) {
    return { ok: false, error: "Invalid subject identifier." };
  }
  const base = validateSubjectInput(input);
  if (!base.ok) return base;
  return { ok: true, data: { ...base.data, id: input.id } };
}

export function validateUpdateUserProfileInput(
  input: UpdateUserProfileInput,
  actorUserId: string,
): ValidationResult<ValidatedUpdateUserProfileInput> {
  if (!isValidUuid(input.userId)) {
    return { ok: false, error: "Invalid user identifier." };
  }

  if (!isAppRole(input.role)) {
    return {
      ok: false,
      error: "Role must be student, teacher, or admin.",
    };
  }

  if (typeof input.isActive !== "boolean") {
    return {
      ok: false,
      error: "Account active status must be a boolean value.",
    };
  }

  // Strict anti-self-lockout protection for the currently signed-in admin
  if (input.userId === actorUserId) {
    if (input.role !== "admin") {
      return {
        ok: false,
        error:
          "Self-lockout protection: you cannot demote your own administrator role.",
      };
    }
    if (!input.isActive) {
      return {
        ok: false,
        error:
          "Self-lockout protection: you cannot deactivate your own administrator account.",
      };
    }
  }

  const rawSectionId =
    typeof input.sectionId === "string" ? input.sectionId.trim() : "";
  const sectionId = rawSectionId.length > 0 ? rawSectionId : null;

  if (sectionId !== null && !isValidUuid(sectionId)) {
    return { ok: false, error: "Invalid section selection." };
  }

  // Only student accounts may be assigned to an academic section
  if (input.role !== "student" && sectionId !== null) {
    return {
      ok: false,
      error: "Only student accounts can be assigned to a class section.",
    };
  }

  const rawRoll =
    typeof input.rollNumber === "string" ? input.rollNumber.trim() : "";
  const rollNumber = rawRoll.length > 0 ? rawRoll.toUpperCase() : null;

  if (
    rollNumber !== null &&
    (rollNumber.length < MIN_ROLL_NUMBER_LENGTH ||
      rollNumber.length > MAX_ROLL_NUMBER_LENGTH)
  ) {
    return {
      ok: false,
      error: `Roll number must be between ${MIN_ROLL_NUMBER_LENGTH} and ${MAX_ROLL_NUMBER_LENGTH} characters.`,
    };
  }

  const department = (input.department ?? "").trim();
  if (department.length < 2 || department.length > MAX_DEPARTMENT_LENGTH) {
    return {
      ok: false,
      error: `Department must be between 2 and ${MAX_DEPARTMENT_LENGTH} characters.`,
    };
  }

  return {
    ok: true,
    data: {
      userId: input.userId,
      role: input.role,
      sectionId,
      rollNumber,
      department,
      isActive: input.isActive,
    },
  };
}

export function validateBulkAssignStudentSectionInput(
  input: BulkAssignStudentSectionInput,
): ValidationResult<ValidatedBulkAssignStudentSectionInput> {
  if (!Array.isArray(input.studentIds) || input.studentIds.length === 0) {
    return {
      ok: false,
      error: "Select at least one student for bulk section assignment.",
    };
  }

  const uniqueIds = Array.from(new Set(input.studentIds));
  if (uniqueIds.length > MAX_BULK_SECTION_STUDENTS) {
    return {
      ok: false,
      error: `Bulk assignment supports at most ${MAX_BULK_SECTION_STUDENTS} students at a time.`,
    };
  }

  if (uniqueIds.some((id) => !isValidUuid(id))) {
    return {
      ok: false,
      error: "One or more selected student identifiers are invalid.",
    };
  }

  const rawSectionId =
    typeof input.sectionId === "string" ? input.sectionId.trim() : "";
  const sectionId = rawSectionId.length > 0 ? rawSectionId : null;

  if (sectionId !== null && !isValidUuid(sectionId)) {
    return { ok: false, error: "Invalid target section identifier." };
  }

  return {
    ok: true,
    data: {
      studentIds: uniqueIds,
      sectionId,
    },
  };
}

export function validateCreateTeacherMappingInput(
  input: CreateTeacherMappingInput,
): ValidationResult<ValidatedCreateTeacherMappingInput> {
  if (!isValidUuid(input.teacherId)) {
    return { ok: false, error: "Please select a valid faculty member." };
  }

  if (!isValidUuid(input.subjectId)) {
    return { ok: false, error: "Please select a valid subject." };
  }

  if (!Array.isArray(input.sectionIds) || input.sectionIds.length === 0) {
    return {
      ok: false,
      error: "Please select at least one section to map.",
    };
  }

  const uniqueSectionIds = Array.from(new Set(input.sectionIds));
  if (uniqueSectionIds.length > MAX_MAPPING_SECTIONS_PER_ACTION) {
    return {
      ok: false,
      error: `You can map at most ${MAX_MAPPING_SECTIONS_PER_ACTION} sections in a single action.`,
    };
  }

  if (uniqueSectionIds.some((id) => !isValidUuid(id))) {
    return {
      ok: false,
      error: "One or more selected section identifiers are invalid.",
    };
  }

  return {
    ok: true,
    data: {
      teacherId: input.teacherId,
      subjectId: input.subjectId,
      sectionIds: uniqueSectionIds,
    },
  };
}

export interface MappingCompatibilityInput {
  teacher: Pick<ProfileRow, "id" | "role" | "is_active"> | null;
  subject: Pick<SubjectRow, "id" | "semester_id"> | null;
  sections: Pick<SectionRow, "id" | "semester_id">[];
  requestedSectionIds: string[];
  existingMappedSectionIds: string[];
}

export interface ValidatedMappingCompatibility {
  newSectionIds: string[];
  skippedSectionIds: string[];
}

export function validateTeacherMappingCompatibility(
  input: MappingCompatibilityInput,
): ValidationResult<ValidatedMappingCompatibility> {
  if (!input.teacher) {
    return { ok: false, error: "Selected faculty account was not found." };
  }
  if (input.teacher.role !== "teacher") {
    return {
      ok: false,
      error: "Mappings can only be assigned to users with the teacher role.",
    };
  }
  if (!input.teacher.is_active) {
    return {
      ok: false,
      error: "Cannot map an inactive faculty account.",
    };
  }
  if (!input.subject) {
    return { ok: false, error: "Selected subject was not found." };
  }

  const sectionMap = new Map(input.sections.map((s) => [s.id, s]));
  for (const sectionId of input.requestedSectionIds) {
    const sec = sectionMap.get(sectionId);
    if (!sec) {
      return {
        ok: false,
        error: "One or more selected sections were not found.",
      };
    }
    if (sec.semester_id !== input.subject.semester_id) {
      return {
        ok: false,
        error:
          "All mapped sections must belong to the same semester as the selected subject.",
      };
    }
  }

  const existingSet = new Set(input.existingMappedSectionIds);
  const newSectionIds: string[] = [];
  const skippedSectionIds: string[] = [];

  for (const sectionId of input.requestedSectionIds) {
    if (existingSet.has(sectionId)) {
      skippedSectionIds.push(sectionId);
    } else {
      newSectionIds.push(sectionId);
    }
  }

  if (newSectionIds.length === 0) {
    return {
      ok: false,
      error:
        "This faculty member is already mapped to the selected subject and section(s).",
    };
  }

  return {
    ok: true,
    data: {
      newSectionIds,
      skippedSectionIds,
    },
  };
}

// ---------------------------------------------------------------------------
// Assembly & KPI Helpers
// ---------------------------------------------------------------------------

export function assembleAdminSemesters(
  semesters: SemesterRow[],
  sections: SectionRow[],
  subjects: SubjectRow[],
): AdminSemesterItem[] {
  const sectionCounts = new Map<string, number>();
  for (const sec of sections) {
    sectionCounts.set(
      sec.semester_id,
      (sectionCounts.get(sec.semester_id) ?? 0) + 1,
    );
  }

  const subjectCounts = new Map<string, number>();
  for (const subj of subjects) {
    subjectCounts.set(
      subj.semester_id,
      (subjectCounts.get(subj.semester_id) ?? 0) + 1,
    );
  }

  return semesters
    .map((sem) => ({
      id: sem.id,
      academicYear: sem.academic_year,
      yearOfStudy: sem.year_of_study,
      semesterNumber: sem.semester_number,
      name: sem.name,
      isActive: sem.is_active,
      sectionCount: sectionCounts.get(sem.id) ?? 0,
      subjectCount: subjectCounts.get(sem.id) ?? 0,
      createdAt: sem.created_at,
      updatedAt: sem.updated_at,
    }))
    .sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      if (a.academicYear !== b.academicYear) {
        return b.academicYear.localeCompare(a.academicYear);
      }
      return b.semesterNumber - a.semesterNumber;
    });
}

export function assembleAdminSections(
  sections: SectionRow[],
  semesters: SemesterRow[],
  profiles: ProfileRow[],
): AdminSectionItem[] {
  const semesterMap = new Map(semesters.map((s) => [s.id, s]));
  const studentCounts = new Map<string, number>();

  for (const p of profiles) {
    if (p.role === "student" && p.is_active && p.section_id) {
      studentCounts.set(
        p.section_id,
        (studentCounts.get(p.section_id) ?? 0) + 1,
      );
    }
  }

  return sections
    .map((sec) => {
      const sem = semesterMap.get(sec.semester_id);
      return {
        id: sec.id,
        semesterId: sec.semester_id,
        semesterName: sem?.name ?? "Unknown Semester",
        academicYear: sem?.academic_year ?? "",
        semesterIsActive: sem?.is_active ?? false,
        code: sec.code,
        branch: sec.branch,
        displayName: sec.display_name,
        isActive: sec.is_active,
        studentCount: studentCounts.get(sec.id) ?? 0,
        createdAt: sec.created_at,
        updatedAt: sec.updated_at,
      };
    })
    .sort((a, b) => {
      if (a.semesterIsActive !== b.semesterIsActive) {
        return a.semesterIsActive ? -1 : 1;
      }
      if (a.semesterName !== b.semesterName) {
        return a.semesterName.localeCompare(b.semesterName);
      }
      return a.code.localeCompare(b.code);
    });
}

export function assembleAdminSubjects(
  subjects: SubjectRow[],
  semesters: SemesterRow[],
  mappings: TeacherMappingRow[],
): AdminSubjectItem[] {
  const semesterMap = new Map(semesters.map((s) => [s.id, s]));
  const mappingCounts = new Map<string, number>();

  for (const m of mappings) {
    mappingCounts.set(
      m.subject_id,
      (mappingCounts.get(m.subject_id) ?? 0) + 1,
    );
  }

  return subjects
    .map((subj) => {
      const sem = semesterMap.get(subj.semester_id);
      return {
        id: subj.id,
        semesterId: subj.semester_id,
        semesterName: sem?.name ?? "Unknown Semester",
        academicYear: sem?.academic_year ?? "",
        semesterIsActive: sem?.is_active ?? false,
        code: subj.code,
        name: subj.name,
        subjectType: subj.subject_type,
        credits: Number(subj.credits),
        isActive: subj.is_active,
        mappingCount: mappingCounts.get(subj.id) ?? 0,
        createdAt: subj.created_at,
        updatedAt: subj.updated_at,
      };
    })
    .sort((a, b) => {
      if (a.semesterIsActive !== b.semesterIsActive) {
        return a.semesterIsActive ? -1 : 1;
      }
      return a.code.localeCompare(b.code);
    });
}

export function assembleAdminUsers(
  profiles: ProfileRow[],
  sections: SectionRow[],
  semesters: SemesterRow[],
  mappings: TeacherMappingRow[],
): AdminUserItem[] {
  const sectionMap = new Map(sections.map((s) => [s.id, s]));
  const semesterMap = new Map(semesters.map((s) => [s.id, s]));
  const teacherMappingCounts = new Map<string, number>();

  for (const m of mappings) {
    teacherMappingCounts.set(
      m.teacher_id,
      (teacherMappingCounts.get(m.teacher_id) ?? 0) + 1,
    );
  }

  const roleOrder: Record<AppRole, number> = {
    admin: 0,
    teacher: 1,
    student: 2,
  };

  return profiles
    .map((p) => {
      const sec = p.section_id ? sectionMap.get(p.section_id) : undefined;
      const sem = sec ? semesterMap.get(sec.semester_id) : undefined;
      return {
        id: p.id,
        email: p.email,
        fullName: p.full_name,
        role: p.role,
        rollNumber: p.roll_number,
        sectionId: p.section_id,
        sectionDisplayName: sec?.display_name ?? null,
        sectionSemesterName: sem?.name ?? null,
        department: p.department,
        isActive: p.is_active,
        mappingCount: teacherMappingCounts.get(p.id) ?? 0,
        createdAt: p.created_at,
        updatedAt: p.updated_at,
      };
    })
    .sort((a, b) => {
      if (roleOrder[a.role] !== roleOrder[b.role]) {
        return roleOrder[a.role] - roleOrder[b.role];
      }
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      if (a.rollNumber && b.rollNumber) {
        return a.rollNumber.localeCompare(b.rollNumber);
      }
      return a.fullName.localeCompare(b.fullName);
    });
}

export function assembleAdminMappings(
  mappings: TeacherMappingRow[],
  profiles: ProfileRow[],
  subjects: SubjectRow[],
  sections: SectionRow[],
  semesters: SemesterRow[],
): AdminMappingItem[] {
  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const sectionMap = new Map(sections.map((s) => [s.id, s]));
  const semesterMap = new Map(semesters.map((s) => [s.id, s]));

  const assembled: AdminMappingItem[] = [];

  for (const m of mappings) {
    const teacher = profileMap.get(m.teacher_id);
    const subject = subjectMap.get(m.subject_id);
    const section = sectionMap.get(m.section_id);
    if (!teacher || !subject || !section) continue;

    const semester = semesterMap.get(subject.semester_id);
    assembled.push({
      id: m.id,
      teacherId: teacher.id,
      teacherName: teacher.full_name,
      teacherEmail: teacher.email,
      teacherIsActive: teacher.is_active,
      subjectId: subject.id,
      subjectCode: subject.code,
      subjectName: subject.name,
      subjectType: subject.subject_type,
      sectionId: section.id,
      sectionCode: section.code,
      sectionDisplayName: section.display_name,
      semesterId: subject.semester_id,
      semesterName: semester?.name ?? "Unknown Semester",
      academicYear: semester?.academic_year ?? "",
      createdAt: m.created_at,
    });
  }

  return assembled.sort((a, b) => {
    if (a.subjectCode !== b.subjectCode) {
      return a.subjectCode.localeCompare(b.subjectCode);
    }
    if (a.sectionCode !== b.sectionCode) {
      return a.sectionCode.localeCompare(b.sectionCode);
    }
    return a.teacherName.localeCompare(b.teacherName);
  });
}

/**
 * Computes active `(subject, section)` pairs within the target semester(s)
 * that currently have zero faculty mappings in `teacher_subject_sections`.
 */
export function computeUnmappedSubjectSections(
  semesters: AdminSemesterItem[],
  sections: AdminSectionItem[],
  subjects: AdminSubjectItem[],
  mappings: AdminMappingItem[],
  semesterIdFilter?: string,
): UnmappedSubjectSection[] {
  const mappedPairs = new Set<string>();
  for (const m of mappings) {
    mappedPairs.add(`${m.subjectId}:${m.sectionId}`);
  }

  const targetSemesters = semesterIdFilter
    ? semesters.filter((s) => s.id === semesterIdFilter)
    : semesters.filter((s) => s.isActive);

  const unmapped: UnmappedSubjectSection[] = [];

  for (const sem of targetSemesters) {
    const semSubjects = subjects.filter(
      (s) => s.semesterId === sem.id && s.isActive,
    );
    const semSections = sections.filter(
      (s) => s.semesterId === sem.id && s.isActive,
    );

    for (const subj of semSubjects) {
      for (const sec of semSections) {
        if (!mappedPairs.has(`${subj.id}:${sec.id}`)) {
          unmapped.push({
            semesterId: sem.id,
            semesterName: sem.name,
            subjectId: subj.id,
            subjectCode: subj.code,
            subjectName: subj.name,
            subjectType: subj.subjectType,
            sectionId: sec.id,
            sectionCode: sec.code,
            sectionDisplayName: sec.displayName,
          });
        }
      }
    }
  }

  return unmapped;
}

export function computeAdminOverviewKpis(
  semesters: AdminSemesterItem[],
  sections: AdminSectionItem[],
  subjects: AdminSubjectItem[],
  users: AdminUserItem[],
  mappings: AdminMappingItem[],
  unmappedSubjectSections: UnmappedSubjectSection[],
): AdminOverviewKpis {
  const activeSemester = semesters.find((s) => s.isActive) ?? null;

  let activeStudents = 0;
  let inactiveStudents = 0;
  let unassignedStudents = 0;
  let activeTeachers = 0;
  let activeAdmins = 0;

  for (const u of users) {
    if (u.role === "student") {
      if (u.isActive) {
        activeStudents += 1;
        if (!u.sectionId) {
          unassignedStudents += 1;
        }
      } else {
        inactiveStudents += 1;
      }
    } else if (u.role === "teacher" && u.isActive) {
      activeTeachers += 1;
    } else if (u.role === "admin" && u.isActive) {
      activeAdmins += 1;
    }
  }

  return {
    activeSemester,
    totalSemesters: semesters.length,
    totalSections: sections.length,
    activeSemesterSections: activeSemester
      ? sections.filter((s) => s.semesterId === activeSemester.id).length
      : 0,
    totalSubjects: subjects.length,
    activeSemesterSubjects: activeSemester
      ? subjects.filter((s) => s.semesterId === activeSemester.id).length
      : 0,
    activeStudents,
    inactiveStudents,
    unassignedStudents,
    activeTeachers,
    activeAdmins,
    totalUsers: users.length,
    totalMappings: mappings.length,
    unmappedSubjectSectionsCount: unmappedSubjectSections.length,
  };
}

export interface AdminSectionVerificationAnalytics {
  sectionId: string;
  sectionCode: string;
  sectionDisplayName: string;
  studentCount: number;
  publishedCourseworkCount: number;
  verifiedCount: number;
  pendingCount: number;
  expectedCount: number;
  verificationRate: number;
}

export interface AdminCourseworkAnalytics {
  publishedAssignmentsCount: number;
  publishedLabsCount: number;
  totalPublishedCoursework: number;
  totalExpectedSubmissions: number;
  totalVerifiedSubmissions: number;
  totalPendingSubmissions: number;
  overallVerificationRate: number;
  overdueCourseworkCount: number;
  dueSoonCourseworkCount: number;
  sectionBreakdown: AdminSectionVerificationAnalytics[];
}

/**
 * Computes institutional completion, verification rate, and deadline health
 * analytics across active-semester sections for the Admin overview portal.
 */
export function computeAdminCourseworkAnalytics(params: {
  sections: AdminSectionItem[];
  activeSemesterId: string | null;
  assignments: AssignmentRow[];
  labs: LabExperimentRow[];
  submissions: SubmissionRow[];
  now?: Date;
}): AdminCourseworkAnalytics {
  const now = params.now ?? new Date();
  const targetSections = params.activeSemesterId
    ? params.sections.filter((s) => s.semesterId === params.activeSemesterId)
    : params.sections;

  const targetSectionIds = new Set(targetSections.map((s) => s.id));
  const studentCountBySection = new Map(
    targetSections.map((s) => [s.id, s.studentCount]),
  );

  const publishedAssignments = params.assignments.filter(
    (a) => a.is_published && targetSectionIds.has(a.section_id),
  );
  const publishedLabs = params.labs.filter(
    (l) => l.is_published && targetSectionIds.has(l.section_id),
  );

  const verifiedByAssignment = new Map<string, number>();
  const verifiedByLab = new Map<string, number>();

  for (const sub of params.submissions) {
    if (sub.status !== "verified") continue;
    if (sub.assignment_id) {
      verifiedByAssignment.set(
        sub.assignment_id,
        (verifiedByAssignment.get(sub.assignment_id) ?? 0) + 1,
      );
    } else if (sub.lab_experiment_id) {
      verifiedByLab.set(
        sub.lab_experiment_id,
        (verifiedByLab.get(sub.lab_experiment_id) ?? 0) + 1,
      );
    }
  }

  const accBySection = new Map<
    string,
    {
      publishedCourseworkCount: number;
      verifiedCount: number;
      expectedCount: number;
    }
  >();

  for (const sec of targetSections) {
    accBySection.set(sec.id, {
      publishedCourseworkCount: 0,
      verifiedCount: 0,
      expectedCount: 0,
    });
  }

  let overdueCourseworkCount = 0;
  let dueSoonCourseworkCount = 0;

  const processCoursework = (
    sectionId: string,
    dueAt: string | null,
    verifiedCount: number,
  ) => {
    const acc = accBySection.get(sectionId);
    if (!acc) return;
    const expected = studentCountBySection.get(sectionId) ?? 0;
    const clampedVerified = Math.min(verifiedCount, expected);
    const pending = Math.max(0, expected - clampedVerified);

    acc.publishedCourseworkCount += 1;
    acc.verifiedCount += clampedVerified;
    acc.expectedCount += expected;

    const deadline = categorizeDeadline(dueAt, now);
    if (deadline.category === "overdue" && pending > 0) {
      overdueCourseworkCount += 1;
    } else if (deadline.category === "due_soon") {
      dueSoonCourseworkCount += 1;
    }
  };

  for (const a of publishedAssignments) {
    processCoursework(a.section_id, a.due_at, verifiedByAssignment.get(a.id) ?? 0);
  }
  for (const l of publishedLabs) {
    processCoursework(l.section_id, l.due_at, verifiedByLab.get(l.id) ?? 0);
  }

  let totalExpectedSubmissions = 0;
  let totalVerifiedSubmissions = 0;

  const sectionBreakdown: AdminSectionVerificationAnalytics[] = targetSections.map(
    (sec) => {
      const acc = accBySection.get(sec.id) ?? {
        publishedCourseworkCount: 0,
        verifiedCount: 0,
        expectedCount: 0,
      };
      const pendingCount = Math.max(0, acc.expectedCount - acc.verifiedCount);
      totalExpectedSubmissions += acc.expectedCount;
      totalVerifiedSubmissions += acc.verifiedCount;

      return {
        sectionId: sec.id,
        sectionCode: sec.code,
        sectionDisplayName: sec.displayName,
        studentCount: sec.studentCount,
        publishedCourseworkCount: acc.publishedCourseworkCount,
        verifiedCount: acc.verifiedCount,
        pendingCount,
        expectedCount: acc.expectedCount,
        verificationRate:
          acc.expectedCount > 0
            ? Math.round((acc.verifiedCount / acc.expectedCount) * 100)
            : 0,
      };
    },
  );

  const totalPendingSubmissions = Math.max(
    0,
    totalExpectedSubmissions - totalVerifiedSubmissions,
  );
  const overallVerificationRate =
    totalExpectedSubmissions > 0
      ? Math.round((totalVerifiedSubmissions / totalExpectedSubmissions) * 100)
      : 0;

  return {
    publishedAssignmentsCount: publishedAssignments.length,
    publishedLabsCount: publishedLabs.length,
    totalPublishedCoursework:
      publishedAssignments.length + publishedLabs.length,
    totalExpectedSubmissions,
    totalVerifiedSubmissions,
    totalPendingSubmissions,
    overallVerificationRate,
    overdueCourseworkCount,
    dueSoonCourseworkCount,
    sectionBreakdown,
  };
}

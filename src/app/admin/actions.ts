"use server";

import { revalidatePath } from "next/cache";
import { isAllowedCollegeEmail } from "@/lib/auth/domain";
import {
  isValidUuid,
  validateBulkAssignStudentSectionInput,
  validateCreateTeacherMappingInput,
  validateSectionInput,
  validateSemesterInput,
  validateSubjectInput,
  validateTeacherMappingCompatibility,
  validateUpdateSectionInput,
  validateUpdateSemesterInput,
  validateUpdateSubjectInput,
  validateUpdateUserProfileInput,
  type BulkAssignStudentSectionInput,
  type CreateTeacherMappingInput,
  type SectionInput,
  type SemesterInput,
  type SubjectInput,
  type UpdateSectionInput,
  type UpdateSemesterInput,
  type UpdateSubjectInput,
  type UpdateUserProfileInput,
} from "@/lib/queries/admin-helpers";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface AdminActionResult<T = undefined> {
  ok: boolean;
  data?: T;
  error?: string;
}

type SupabaseClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

interface VerifiedAdminContext {
  supabase: SupabaseClient;
  userId: string;
}

function revalidateAllPortalPaths() {
  revalidatePath("/admin");
  revalidatePath("/admin/academics");
  revalidatePath("/admin/users");
  revalidatePath("/admin/mappings");
  revalidatePath("/teacher");
  revalidatePath("/teacher/assignments");
  revalidatePath("/teacher/labs");
  revalidatePath("/teacher/submissions");
  revalidatePath("/student");
  revalidatePath("/student/assignments");
  revalidatePath("/student/labs");
  revalidatePath("/student/submissions");
}

async function requireAdminActionContext(): Promise<
  { ok: true; ctx: VerifiedAdminContext } | { ok: false; error: string }
> {
  if (!hasSupabasePublicEnv()) {
    return {
      ok: false,
      error: "StudentHub backend is not configured in this environment.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !isAllowedCollegeEmail(user.email)) {
    return {
      ok: false,
      error: "Please sign in with your @poornima.org institutional account.",
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    !profile.is_active ||
    profile.role !== "admin"
  ) {
    return {
      ok: false,
      error: "Only active administrator accounts can perform this action.",
    };
  }

  return {
    ok: true,
    ctx: {
      supabase,
      userId: user.id,
    },
  };
}

// ===========================================================================
// 1. Semesters CRUD & Active Semester Management
// ===========================================================================

export async function createSemester(
  input: SemesterInput,
): Promise<AdminActionResult<{ id: string }>> {
  const auth = await requireAdminActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const validated = validateSemesterInput(input);
  if (!validated.ok) return { ok: false, error: validated.error };

  const { supabase } = auth.ctx;

  if (validated.data.isActive) {
    const { error: deactivateError } = await supabase
      .from("semesters")
      .update({ is_active: false })
      .eq("is_active", true);

    if (deactivateError) {
      return {
        ok: false,
        error: "Unable to deactivate the current active semester.",
      };
    }
  }

  const { data, error } = await supabase
    .from("semesters")
    .insert({
      academic_year: validated.data.academicYear,
      year_of_study: validated.data.yearOfStudy,
      semester_number: validated.data.semesterNumber,
      name: validated.data.name,
      is_active: validated.data.isActive,
    })
    .select("id")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      return {
        ok: false,
        error: `Semester ${validated.data.semesterNumber} for academic year ${validated.data.academicYear} already exists.`,
      };
    }
    return { ok: false, error: "Unable to create semester. Please try again." };
  }

  revalidateAllPortalPaths();
  return { ok: true, data: { id: data.id } };
}

export async function updateSemester(
  input: UpdateSemesterInput,
): Promise<AdminActionResult<{ id: string }>> {
  const auth = await requireAdminActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const validated = validateUpdateSemesterInput(input);
  if (!validated.ok) return { ok: false, error: validated.error };

  const { supabase } = auth.ctx;

  if (validated.data.isActive) {
    const { error: deactivateError } = await supabase
      .from("semesters")
      .update({ is_active: false })
      .neq("id", validated.data.id)
      .eq("is_active", true);

    if (deactivateError) {
      return {
        ok: false,
        error: "Unable to switch the active semester.",
      };
    }
  }

  const { data, error } = await supabase
    .from("semesters")
    .update({
      academic_year: validated.data.academicYear,
      year_of_study: validated.data.yearOfStudy,
      semester_number: validated.data.semesterNumber,
      name: validated.data.name,
      is_active: validated.data.isActive,
    })
    .eq("id", validated.data.id)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: `Semester ${validated.data.semesterNumber} for academic year ${validated.data.academicYear} already exists.`,
      };
    }
    return { ok: false, error: "Unable to update semester. Please try again." };
  }

  if (!data) {
    return { ok: false, error: "Semester not found." };
  }

  revalidateAllPortalPaths();
  return { ok: true, data: { id: data.id } };
}

export async function setActiveSemester(
  semesterId: string,
): Promise<AdminActionResult<{ id: string }>> {
  const auth = await requireAdminActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  if (!isValidUuid(semesterId)) {
    return { ok: false, error: "Invalid semester identifier." };
  }

  const { supabase } = auth.ctx;

  const { data: target, error: findError } = await supabase
    .from("semesters")
    .select("id")
    .eq("id", semesterId)
    .maybeSingle();

  if (findError || !target) {
    return { ok: false, error: "Semester not found." };
  }

  const { error: deactivateError } = await supabase
    .from("semesters")
    .update({ is_active: false })
    .neq("id", semesterId)
    .eq("is_active", true);

  if (deactivateError) {
    return {
      ok: false,
      error: "Unable to deactivate the previously active semester.",
    };
  }

  const { error: activateError } = await supabase
    .from("semesters")
    .update({ is_active: true })
    .eq("id", semesterId);

  if (activateError) {
    return { ok: false, error: "Unable to activate the selected semester." };
  }

  revalidateAllPortalPaths();
  return { ok: true, data: { id: semesterId } };
}

export async function deleteSemester(
  semesterId: string,
): Promise<AdminActionResult> {
  const auth = await requireAdminActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  if (!isValidUuid(semesterId)) {
    return { ok: false, error: "Invalid semester identifier." };
  }

  const { supabase } = auth.ctx;

  const [secCheck, subjCheck] = await Promise.all([
    supabase
      .from("sections")
      .select("id")
      .eq("semester_id", semesterId)
      .limit(1),
    supabase
      .from("subjects")
      .select("id")
      .eq("semester_id", semesterId)
      .limit(1),
  ]);

  if (secCheck.error || subjCheck.error) {
    return {
      ok: false,
      error: "Unable to verify semester dependencies before deletion.",
    };
  }

  if ((secCheck.data?.length ?? 0) > 0 || (subjCheck.data?.length ?? 0) > 0) {
    return {
      ok: false,
      error:
        "Cannot delete this semester while dependent sections or subjects still exist. Remove or reassign them first.",
    };
  }

  const { error } = await supabase
    .from("semesters")
    .delete()
    .eq("id", semesterId);

  if (error) {
    if (error.code === "23503") {
      return {
        ok: false,
        error:
          "Cannot delete this semester because dependent academic records reference it.",
      };
    }
    return { ok: false, error: "Unable to delete semester. Please try again." };
  }

  revalidateAllPortalPaths();
  return { ok: true };
}

// ===========================================================================
// 2. Sections CRUD
// ===========================================================================

export async function createSection(
  input: SectionInput,
): Promise<AdminActionResult<{ id: string }>> {
  const auth = await requireAdminActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const validated = validateSectionInput(input);
  if (!validated.ok) return { ok: false, error: validated.error };

  const { supabase } = auth.ctx;

  const { data: sem, error: semError } = await supabase
    .from("semesters")
    .select("id")
    .eq("id", validated.data.semesterId)
    .maybeSingle();

  if (semError || !sem) {
    return { ok: false, error: "Selected semester was not found." };
  }

  const { data, error } = await supabase
    .from("sections")
    .insert({
      semester_id: validated.data.semesterId,
      code: validated.data.code,
      branch: validated.data.branch,
      display_name: validated.data.displayName,
      is_active: validated.data.isActive,
    })
    .select("id")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      return {
        ok: false,
        error: `Section code "${validated.data.code}" already exists in this semester.`,
      };
    }
    return { ok: false, error: "Unable to create section. Please try again." };
  }

  revalidateAllPortalPaths();
  return { ok: true, data: { id: data.id } };
}

export async function updateSection(
  input: UpdateSectionInput,
): Promise<AdminActionResult<{ id: string }>> {
  const auth = await requireAdminActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const validated = validateUpdateSectionInput(input);
  if (!validated.ok) return { ok: false, error: validated.error };

  const { supabase } = auth.ctx;

  const { data: sem, error: semError } = await supabase
    .from("semesters")
    .select("id")
    .eq("id", validated.data.semesterId)
    .maybeSingle();

  if (semError || !sem) {
    return { ok: false, error: "Selected semester was not found." };
  }

  const { data, error } = await supabase
    .from("sections")
    .update({
      semester_id: validated.data.semesterId,
      code: validated.data.code,
      branch: validated.data.branch,
      display_name: validated.data.displayName,
      is_active: validated.data.isActive,
    })
    .eq("id", validated.data.id)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: `Section code "${validated.data.code}" already exists in this semester.`,
      };
    }
    return { ok: false, error: "Unable to update section. Please try again." };
  }

  if (!data) {
    return { ok: false, error: "Section not found." };
  }

  revalidateAllPortalPaths();
  return { ok: true, data: { id: data.id } };
}

export async function deleteSection(
  sectionId: string,
): Promise<AdminActionResult> {
  const auth = await requireAdminActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  if (!isValidUuid(sectionId)) {
    return { ok: false, error: "Invalid section identifier." };
  }

  const { supabase } = auth.ctx;

  const { error } = await supabase
    .from("sections")
    .delete()
    .eq("id", sectionId);

  if (error) {
    if (error.code === "23503") {
      return {
        ok: false,
        error:
          "Cannot delete this section because dependent academic records reference it.",
      };
    }
    return { ok: false, error: "Unable to delete section. Please try again." };
  }

  revalidateAllPortalPaths();
  return { ok: true };
}

// ===========================================================================
// 3. Subjects CRUD
// ===========================================================================

export async function createSubject(
  input: SubjectInput,
): Promise<AdminActionResult<{ id: string }>> {
  const auth = await requireAdminActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const validated = validateSubjectInput(input);
  if (!validated.ok) return { ok: false, error: validated.error };

  const { supabase } = auth.ctx;

  const { data: sem, error: semError } = await supabase
    .from("semesters")
    .select("id")
    .eq("id", validated.data.semesterId)
    .maybeSingle();

  if (semError || !sem) {
    return { ok: false, error: "Selected semester was not found." };
  }

  const { data, error } = await supabase
    .from("subjects")
    .insert({
      semester_id: validated.data.semesterId,
      code: validated.data.code,
      name: validated.data.name,
      subject_type: validated.data.subjectType,
      credits: validated.data.credits,
      is_active: validated.data.isActive,
    })
    .select("id")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      return {
        ok: false,
        error: `Subject code "${validated.data.code}" already exists in this semester.`,
      };
    }
    return { ok: false, error: "Unable to create subject. Please try again." };
  }

  revalidateAllPortalPaths();
  return { ok: true, data: { id: data.id } };
}

export async function updateSubject(
  input: UpdateSubjectInput,
): Promise<AdminActionResult<{ id: string }>> {
  const auth = await requireAdminActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const validated = validateUpdateSubjectInput(input);
  if (!validated.ok) return { ok: false, error: validated.error };

  const { supabase } = auth.ctx;

  const { data: sem, error: semError } = await supabase
    .from("semesters")
    .select("id")
    .eq("id", validated.data.semesterId)
    .maybeSingle();

  if (semError || !sem) {
    return { ok: false, error: "Selected semester was not found." };
  }

  const { data, error } = await supabase
    .from("subjects")
    .update({
      semester_id: validated.data.semesterId,
      code: validated.data.code,
      name: validated.data.name,
      subject_type: validated.data.subjectType,
      credits: validated.data.credits,
      is_active: validated.data.isActive,
    })
    .eq("id", validated.data.id)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: `Subject code "${validated.data.code}" already exists in this semester.`,
      };
    }
    return { ok: false, error: "Unable to update subject. Please try again." };
  }

  if (!data) {
    return { ok: false, error: "Subject not found." };
  }

  revalidateAllPortalPaths();
  return { ok: true, data: { id: data.id } };
}

export async function deleteSubject(
  subjectId: string,
): Promise<AdminActionResult> {
  const auth = await requireAdminActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  if (!isValidUuid(subjectId)) {
    return { ok: false, error: "Invalid subject identifier." };
  }

  const { supabase } = auth.ctx;

  const { error } = await supabase
    .from("subjects")
    .delete()
    .eq("id", subjectId);

  if (error) {
    if (error.code === "23503") {
      return {
        ok: false,
        error:
          "Cannot delete this subject because dependent academic records reference it.",
      };
    }
    return { ok: false, error: "Unable to delete subject. Please try again." };
  }

  revalidateAllPortalPaths();
  return { ok: true };
}

// ===========================================================================
// 4. User Directory & RBAC Provisioning (with Anti-Self-Lockout)
// ===========================================================================

export async function updateUserProfile(
  input: UpdateUserProfileInput,
): Promise<AdminActionResult<{ userId: string }>> {
  const auth = await requireAdminActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const validated = validateUpdateUserProfileInput(input, auth.ctx.userId);
  if (!validated.ok) return { ok: false, error: validated.error };

  const { supabase } = auth.ctx;

  if (validated.data.sectionId) {
    const { data: sec, error: secError } = await supabase
      .from("sections")
      .select("id")
      .eq("id", validated.data.sectionId)
      .maybeSingle();

    if (secError || !sec) {
      return { ok: false, error: "Selected section was not found." };
    }
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({
      role: validated.data.role,
      section_id: validated.data.sectionId,
      roll_number: validated.data.rollNumber,
      department: validated.data.department,
      is_active: validated.data.isActive,
    })
    .eq("id", validated.data.userId)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: `Roll number "${validated.data.rollNumber}" is already assigned to another account.`,
      };
    }
    return {
      ok: false,
      error: "Unable to update user profile. Please try again.",
    };
  }

  if (!data) {
    return { ok: false, error: "User profile not found." };
  }

  revalidateAllPortalPaths();
  return { ok: true, data: { userId: data.id } };
}

export async function bulkAssignStudentSection(
  input: BulkAssignStudentSectionInput,
): Promise<AdminActionResult<{ updatedCount: number }>> {
  const auth = await requireAdminActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const validated = validateBulkAssignStudentSectionInput(input);
  if (!validated.ok) return { ok: false, error: validated.error };

  const { supabase } = auth.ctx;

  if (validated.data.sectionId) {
    const { data: sec, error: secError } = await supabase
      .from("sections")
      .select("id")
      .eq("id", validated.data.sectionId)
      .maybeSingle();

    if (secError || !sec) {
      return { ok: false, error: "Selected target section was not found." };
    }
  }

  const { data: targets, error: targetsError } = await supabase
    .from("profiles")
    .select("id, role")
    .in("id", validated.data.studentIds);

  if (targetsError) {
    return {
      ok: false,
      error: "Unable to verify selected student accounts.",
    };
  }

  const found = targets ?? [];
  if (found.length !== validated.data.studentIds.length) {
    return {
      ok: false,
      error: "One or more selected student accounts were not found.",
    };
  }

  if (found.some((u) => u.role !== "student")) {
    return {
      ok: false,
      error:
        "Bulk section assignment is only permitted for accounts with the student role.",
    };
  }

  const { data: updated, error: updateError } = await supabase
    .from("profiles")
    .update({ section_id: validated.data.sectionId })
    .in("id", validated.data.studentIds)
    .select("id");

  if (updateError) {
    return {
      ok: false,
      error: "Unable to assign section to selected students.",
    };
  }

  revalidateAllPortalPaths();
  return { ok: true, data: { updatedCount: updated?.length ?? 0 } };
}

// ===========================================================================
// 5. Teacher-Subject-Section Mappings
// ===========================================================================

export async function createTeacherMapping(
  input: CreateTeacherMappingInput,
): Promise<
  AdminActionResult<{
    createdIds: string[];
    createdCount: number;
    skippedCount: number;
  }>
> {
  const auth = await requireAdminActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const validated = validateCreateTeacherMappingInput(input);
  if (!validated.ok) return { ok: false, error: validated.error };

  const { supabase } = auth.ctx;

  const [teacherRes, subjectRes, sectionsRes, existingRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, role, is_active")
      .eq("id", validated.data.teacherId)
      .maybeSingle(),
    supabase
      .from("subjects")
      .select("id, semester_id")
      .eq("id", validated.data.subjectId)
      .maybeSingle(),
    supabase
      .from("sections")
      .select("id, semester_id")
      .in("id", validated.data.sectionIds),
    supabase
      .from("teacher_subject_sections")
      .select("section_id")
      .eq("teacher_id", validated.data.teacherId)
      .eq("subject_id", validated.data.subjectId)
      .in("section_id", validated.data.sectionIds),
  ]);

  if (
    teacherRes.error ||
    subjectRes.error ||
    sectionsRes.error ||
    existingRes.error
  ) {
    return {
      ok: false,
      error: "Unable to verify faculty, subject, or section records.",
    };
  }

  const compatibility = validateTeacherMappingCompatibility({
    teacher: teacherRes.data ?? null,
    subject: subjectRes.data ?? null,
    sections: sectionsRes.data ?? [],
    requestedSectionIds: validated.data.sectionIds,
    existingMappedSectionIds: (existingRes.data ?? []).map((r) => r.section_id),
  });

  if (!compatibility.ok) {
    return { ok: false, error: compatibility.error };
  }

  const rowsToInsert = compatibility.data.newSectionIds.map((sectionId) => ({
    teacher_id: validated.data.teacherId,
    subject_id: validated.data.subjectId,
    section_id: sectionId,
  }));

  const { data: inserted, error: insertError } = await supabase
    .from("teacher_subject_sections")
    .insert(rowsToInsert)
    .select("id");

  if (insertError || !inserted) {
    if (insertError?.code === "23505") {
      return {
        ok: false,
        error: "One or more selected teacher-subject-section mappings already exist.",
      };
    }
    return {
      ok: false,
      error: "Unable to create faculty mappings. Please try again.",
    };
  }

  revalidateAllPortalPaths();
  return {
    ok: true,
    data: {
      createdIds: inserted.map((r) => r.id),
      createdCount: inserted.length,
      skippedCount: compatibility.data.skippedSectionIds.length,
    },
  };
}

export async function deleteTeacherMapping(
  mappingId: string,
): Promise<AdminActionResult> {
  const auth = await requireAdminActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  if (!isValidUuid(mappingId)) {
    return { ok: false, error: "Invalid mapping identifier." };
  }

  const { supabase } = auth.ctx;

  const { error } = await supabase
    .from("teacher_subject_sections")
    .delete()
    .eq("id", mappingId);

  if (error) {
    return {
      ok: false,
      error: "Unable to remove teacher mapping. Please try again.",
    };
  }

  revalidateAllPortalPaths();
  return { ok: true };
}

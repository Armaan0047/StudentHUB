"use server";

import { revalidatePath } from "next/cache";
import { isAllowedCollegeEmail } from "@/lib/auth/domain";
import {
  isValidUuid,
  isVerifiedLikeStatus,
  validateBulkVerifySubmissionsInput,
  validateCreateAssignmentInput,
  validateCreateLabExperimentInput,
  validateUpdateAssignmentInput,
  validateUpdateLabExperimentInput,
  validateVerifyStudentSubmissionInput,
  type BulkVerifySubmissionsInput,
  type CreateAssignmentInput,
  type CreateLabExperimentInput,
  type RosterStudentSubmission,
  type UpdateAssignmentInput,
  type UpdateLabExperimentInput,
  type VerifyStudentSubmissionInput,
} from "@/lib/queries/teacher-helpers";
import type { Database } from "@/lib/supabase/database.types";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface TeacherActionResult<T = undefined> {
  ok: boolean;
  data?: T;
  error?: string;
}

type SupabaseClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

interface VerifiedFacultyContext {
  supabase: SupabaseClient;
  userId: string;
  role: "teacher" | "admin";
}

function revalidateAcademicPaths() {
  revalidatePath("/teacher");
  revalidatePath("/teacher/assignments");
  revalidatePath("/teacher/labs");
  revalidatePath("/teacher/submissions");
  revalidatePath("/student");
  revalidatePath("/student/assignments");
  revalidatePath("/student/labs");
  revalidatePath("/student/submissions");
}

async function requireTeacherActionContext(): Promise<
  { ok: true; ctx: VerifiedFacultyContext } | { ok: false; error: string }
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
    (profile.role !== "teacher" && profile.role !== "admin")
  ) {
    return {
      ok: false,
      error: "Only active faculty accounts can perform this action.",
    };
  }

  return {
    ok: true,
    ctx: {
      supabase,
      userId: user.id,
      role: profile.role,
    },
  };
}

async function assertTeacherAssignedToPairs(
  ctx: VerifiedFacultyContext,
  subjectId: string,
  sectionIds: string[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (ctx.role === "admin") {
    return { ok: true };
  }

  const { data: mappings, error } = await ctx.supabase
    .from("teacher_subject_sections")
    .select("section_id")
    .eq("teacher_id", ctx.userId)
    .eq("subject_id", subjectId)
    .in("section_id", sectionIds);

  if (error) {
    return {
      ok: false,
      error: "Unable to verify your subject-section assignment.",
    };
  }

  const allowedSections = new Set((mappings ?? []).map((m) => m.section_id));
  const unauthorized = sectionIds.filter((id) => !allowedSections.has(id));
  if (unauthorized.length > 0) {
    return {
      ok: false,
      error:
        "You are not assigned to one or more of the selected subject-section pairs.",
    };
  }

  return { ok: true };
}

// ============================================================================
// Assignment Actions
// ============================================================================

export async function createAssignment(
  input: CreateAssignmentInput,
): Promise<TeacherActionResult<{ createdIds: string[]; count: number }>> {
  const validated = validateCreateAssignmentInput(input);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

  const auth = await requireTeacherActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { ctx } = auth;
  const {
    subjectId,
    sectionIds,
    title,
    description,
    instructions,
    dueAt,
    maxMarks,
    isPublished,
  } = validated.value;

  const mappingCheck = await assertTeacherAssignedToPairs(
    ctx,
    subjectId,
    sectionIds,
  );
  if (!mappingCheck.ok) {
    return { ok: false, error: mappingCheck.error };
  }

  const rows: Database["public"]["Tables"]["assignments"]["Insert"][] =
    sectionIds.map((sectionId) => ({
      subject_id: subjectId,
      section_id: sectionId,
      created_by: ctx.userId,
      title,
      description,
      instructions,
      due_at: dueAt,
      max_marks: maxMarks,
      is_published: isPublished,
    }));

  const { data: created, error: insertError } = await ctx.supabase
    .from("assignments")
    .insert(rows)
    .select("id");

  if (insertError || !created) {
    return {
      ok: false,
      error: "Could not create assignment. Please verify your inputs and retry.",
    };
  }

  revalidateAcademicPaths();
  return {
    ok: true,
    data: {
      createdIds: created.map((r) => r.id),
      count: created.length,
    },
  };
}

export async function updateAssignment(
  input: UpdateAssignmentInput,
): Promise<TeacherActionResult<{ id: string }>> {
  const validated = validateUpdateAssignmentInput(input);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

  const auth = await requireTeacherActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { ctx } = auth;
  const { id, title, description, instructions, dueAt, maxMarks, isPublished } =
    validated.value;

  const { data: existing, error: lookupError } = await ctx.supabase
    .from("assignments")
    .select("id, subject_id, section_id")
    .eq("id", id)
    .maybeSingle();

  if (lookupError || !existing) {
    return {
      ok: false,
      error: "Assignment not found or you do not have access to edit it.",
    };
  }

  const mappingCheck = await assertTeacherAssignedToPairs(
    ctx,
    existing.subject_id,
    [existing.section_id],
  );
  if (!mappingCheck.ok) {
    return { ok: false, error: mappingCheck.error };
  }

  const { error: updateError } = await ctx.supabase
    .from("assignments")
    .update({
      title,
      description,
      instructions,
      due_at: dueAt,
      max_marks: maxMarks,
      is_published: isPublished,
    })
    .eq("id", id);

  if (updateError) {
    if (updateError.code === "23514") {
      return {
        ok: false,
        error:
          updateError.message ||
          "Cannot update max marks below an existing student submission score.",
      };
    }
    return {
      ok: false,
      error: "Could not update assignment. Please try again.",
    };
  }

  revalidateAcademicPaths();
  return { ok: true, data: { id } };
}

export async function toggleAssignmentPublish(input: {
  id: string;
  isPublished: boolean;
}): Promise<TeacherActionResult<{ id: string; isPublished: boolean }>> {
  if (!isValidUuid(input?.id) || typeof input?.isPublished !== "boolean") {
    return { ok: false, error: "Invalid assignment publish toggle request." };
  }

  const auth = await requireTeacherActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { ctx } = auth;
  const { data: existing, error: lookupError } = await ctx.supabase
    .from("assignments")
    .select("id, subject_id, section_id")
    .eq("id", input.id)
    .maybeSingle();

  if (lookupError || !existing) {
    return {
      ok: false,
      error: "Assignment not found or you do not have access to modify it.",
    };
  }

  const mappingCheck = await assertTeacherAssignedToPairs(
    ctx,
    existing.subject_id,
    [existing.section_id],
  );
  if (!mappingCheck.ok) {
    return { ok: false, error: mappingCheck.error };
  }

  const { error: updateError } = await ctx.supabase
    .from("assignments")
    .update({ is_published: input.isPublished })
    .eq("id", input.id);

  if (updateError) {
    return {
      ok: false,
      error: "Unable to update assignment visibility. Please try again.",
    };
  }

  revalidateAcademicPaths();
  return { ok: true, data: { id: input.id, isPublished: input.isPublished } };
}

export async function deleteAssignment(input: {
  id: string;
}): Promise<TeacherActionResult<{ id: string }>> {
  if (!isValidUuid(input?.id)) {
    return { ok: false, error: "Invalid assignment identifier." };
  }

  const auth = await requireTeacherActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { ctx } = auth;
  const { data: existing, error: lookupError } = await ctx.supabase
    .from("assignments")
    .select("id, subject_id, section_id")
    .eq("id", input.id)
    .maybeSingle();

  if (lookupError || !existing) {
    return {
      ok: false,
      error: "Assignment not found or you do not have permission to delete it.",
    };
  }

  const mappingCheck = await assertTeacherAssignedToPairs(
    ctx,
    existing.subject_id,
    [existing.section_id],
  );
  if (!mappingCheck.ok) {
    return { ok: false, error: mappingCheck.error };
  }

  // Preserve historical academic records: never delete coursework with submissions or progress.
  const [subCheck, progCheck] = await Promise.all([
    ctx.supabase
      .from("submissions")
      .select("id")
      .eq("assignment_id", input.id)
      .limit(1),
    ctx.supabase
      .from("student_task_progress")
      .select("id")
      .eq("assignment_id", input.id)
      .limit(1),
  ]);

  if (subCheck.error || progCheck.error) {
    return {
      ok: false,
      error: "Unable to verify dependent academic records before deletion.",
    };
  }

  if ((subCheck.data?.length ?? 0) > 0 || (progCheck.data?.length ?? 0) > 0) {
    return {
      ok: false,
      error:
        "Cannot delete an assignment with existing student progress or submission records. Unpublish it instead to preserve academic history.",
    };
  }

  const { data: attachmentCheck, error: attachmentCheckError } =
    await ctx.supabase
      .from("attachments")
      .select("id, storage_path")
      .eq("assignment_id", input.id);

  if (attachmentCheckError) {
    return {
      ok: false,
      error: "Unable to verify attachments before deleting assignment.",
    };
  }

  if ((attachmentCheck?.length ?? 0) > 0) {
    return {
      ok: false,
      error:
        "Remove attached files from this assignment before deleting it, or unpublish it to keep materials archived.",
    };
  }

  const { error: deleteError } = await ctx.supabase
    .from("assignments")
    .delete()
    .eq("id", input.id);

  if (deleteError) {
    if (deleteError.code === "23503") {
      return {
        ok: false,
        error:
          "Cannot delete this assignment because historical academic records reference it. Unpublish it instead.",
      };
    }
    return {
      ok: false,
      error: "Could not delete assignment. Please try again.",
    };
  }

  revalidateAcademicPaths();
  return { ok: true, data: { id: input.id } };
}

// ============================================================================
// Lab Experiment Actions
// ============================================================================

export async function createLabExperiment(
  input: CreateLabExperimentInput,
): Promise<TeacherActionResult<{ createdIds: string[]; count: number }>> {
  const validated = validateCreateLabExperimentInput(input);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

  const auth = await requireTeacherActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { ctx } = auth;
  const {
    subjectId,
    sectionIds,
    experimentNumber,
    title,
    aim,
    instructions,
    dueAt,
    maxMarks,
    isPublished,
  } = validated.value;

  const mappingCheck = await assertTeacherAssignedToPairs(
    ctx,
    subjectId,
    sectionIds,
  );
  if (!mappingCheck.ok) {
    return { ok: false, error: mappingCheck.error };
  }

  const rows: Database["public"]["Tables"]["lab_experiments"]["Insert"][] =
    sectionIds.map((sectionId) => ({
      subject_id: subjectId,
      section_id: sectionId,
      created_by: ctx.userId,
      experiment_number: experimentNumber,
      title,
      aim,
      instructions,
      due_at: dueAt,
      max_marks: maxMarks,
      is_published: isPublished,
    }));

  const { data: created, error: insertError } = await ctx.supabase
    .from("lab_experiments")
    .insert(rows)
    .select("id");

  if (insertError || !created) {
    const isDuplicate = insertError?.code === "23505";
    return {
      ok: false,
      error: isDuplicate
        ? `Experiment #${experimentNumber} already exists for one of the selected sections.`
        : "Could not create lab experiment. Please try again.",
    };
  }

  revalidateAcademicPaths();
  return {
    ok: true,
    data: {
      createdIds: created.map((r) => r.id),
      count: created.length,
    },
  };
}

export async function updateLabExperiment(
  input: UpdateLabExperimentInput,
): Promise<TeacherActionResult<{ id: string }>> {
  const validated = validateUpdateLabExperimentInput(input);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

  const auth = await requireTeacherActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { ctx } = auth;
  const {
    id,
    experimentNumber,
    title,
    aim,
    instructions,
    dueAt,
    maxMarks,
    isPublished,
  } = validated.value;

  const { data: existing, error: lookupError } = await ctx.supabase
    .from("lab_experiments")
    .select("id, subject_id, section_id")
    .eq("id", id)
    .maybeSingle();

  if (lookupError || !existing) {
    return {
      ok: false,
      error: "Lab experiment not found or you do not have access to edit it.",
    };
  }

  const mappingCheck = await assertTeacherAssignedToPairs(
    ctx,
    existing.subject_id,
    [existing.section_id],
  );
  if (!mappingCheck.ok) {
    return { ok: false, error: mappingCheck.error };
  }

  const { error: updateError } = await ctx.supabase
    .from("lab_experiments")
    .update({
      experiment_number: experimentNumber,
      title,
      aim,
      instructions,
      due_at: dueAt,
      max_marks: maxMarks,
      is_published: isPublished,
    })
    .eq("id", id);

  if (updateError) {
    const isDuplicate = updateError.code === "23505";
    if (updateError.code === "23514") {
      return {
        ok: false,
        error:
          updateError.message ||
          "Cannot update max marks below an existing student submission score.",
      };
    }
    return {
      ok: false,
      error: isDuplicate
        ? `Experiment #${experimentNumber} already exists for this section.`
        : "Could not update lab experiment. Please try again.",
    };
  }

  revalidateAcademicPaths();
  return { ok: true, data: { id } };
}

export async function toggleLabExperimentPublish(input: {
  id: string;
  isPublished: boolean;
}): Promise<TeacherActionResult<{ id: string; isPublished: boolean }>> {
  if (!isValidUuid(input?.id) || typeof input?.isPublished !== "boolean") {
    return {
      ok: false,
      error: "Invalid lab experiment publish toggle request.",
    };
  }

  const auth = await requireTeacherActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { ctx } = auth;
  const { data: existing, error: lookupError } = await ctx.supabase
    .from("lab_experiments")
    .select("id, subject_id, section_id")
    .eq("id", input.id)
    .maybeSingle();

  if (lookupError || !existing) {
    return {
      ok: false,
      error: "Lab experiment not found or you do not have access to modify it.",
    };
  }

  const mappingCheck = await assertTeacherAssignedToPairs(
    ctx,
    existing.subject_id,
    [existing.section_id],
  );
  if (!mappingCheck.ok) {
    return { ok: false, error: mappingCheck.error };
  }

  const { error: updateError } = await ctx.supabase
    .from("lab_experiments")
    .update({ is_published: input.isPublished })
    .eq("id", input.id);

  if (updateError) {
    return {
      ok: false,
      error: "Unable to update lab experiment visibility. Please try again.",
    };
  }

  revalidateAcademicPaths();
  return { ok: true, data: { id: input.id, isPublished: input.isPublished } };
}

export async function deleteLabExperiment(input: {
  id: string;
}): Promise<TeacherActionResult<{ id: string }>> {
  if (!isValidUuid(input?.id)) {
    return { ok: false, error: "Invalid lab experiment identifier." };
  }

  const auth = await requireTeacherActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { ctx } = auth;
  const { data: existing, error: lookupError } = await ctx.supabase
    .from("lab_experiments")
    .select("id, subject_id, section_id")
    .eq("id", input.id)
    .maybeSingle();

  if (lookupError || !existing) {
    return {
      ok: false,
      error:
        "Lab experiment not found or you do not have permission to delete it.",
    };
  }

  const mappingCheck = await assertTeacherAssignedToPairs(
    ctx,
    existing.subject_id,
    [existing.section_id],
  );
  if (!mappingCheck.ok) {
    return { ok: false, error: mappingCheck.error };
  }

  // Preserve historical academic records: never delete coursework with submissions or progress.
  const [subCheck, progCheck] = await Promise.all([
    ctx.supabase
      .from("submissions")
      .select("id")
      .eq("lab_experiment_id", input.id)
      .limit(1),
    ctx.supabase
      .from("student_task_progress")
      .select("id")
      .eq("lab_experiment_id", input.id)
      .limit(1),
  ]);

  if (subCheck.error || progCheck.error) {
    return {
      ok: false,
      error: "Unable to verify dependent academic records before deletion.",
    };
  }

  if ((subCheck.data?.length ?? 0) > 0 || (progCheck.data?.length ?? 0) > 0) {
    return {
      ok: false,
      error:
        "Cannot delete a lab experiment with existing student progress or submission records. Unpublish it instead to preserve academic history.",
    };
  }

  const { data: attachmentCheck, error: attachmentCheckError } =
    await ctx.supabase
      .from("attachments")
      .select("id, storage_path")
      .eq("lab_experiment_id", input.id);

  if (attachmentCheckError) {
    return {
      ok: false,
      error: "Unable to verify attachments before deleting lab experiment.",
    };
  }

  if ((attachmentCheck?.length ?? 0) > 0) {
    return {
      ok: false,
      error:
        "Remove attached files from this lab experiment before deleting it, or unpublish it to keep materials archived.",
    };
  }

  const { error: deleteError } = await ctx.supabase
    .from("lab_experiments")
    .delete()
    .eq("id", input.id);

  if (deleteError) {
    if (deleteError.code === "23503") {
      return {
        ok: false,
        error:
          "Cannot delete this lab experiment because historical academic records reference it. Unpublish it instead.",
      };
    }
    return {
      ok: false,
      error: "Could not delete lab experiment. Please try again.",
    };
  }

  revalidateAcademicPaths();
  return { ok: true, data: { id: input.id } };
}

// ============================================================================
// Individual & Bulk Submission Verification Actions
// ============================================================================

export async function verifyStudentSubmission(
  input: VerifyStudentSubmissionInput,
): Promise<TeacherActionResult<RosterStudentSubmission>> {
  const initialCheck = validateVerifyStudentSubmissionInput(input);
  if (!initialCheck.ok) {
    return { ok: false, error: initialCheck.error };
  }

  const auth = await requireTeacherActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { ctx } = auth;
  const { targetType, targetId, studentId, status, marks, facultyRemarks } =
    initialCheck.value;

  const targetTable =
    targetType === "assignment" ? "assignments" : "lab_experiments";
  const targetColumn =
    targetType === "assignment" ? "assignment_id" : "lab_experiment_id";

  const { data: targetRow, error: targetError } = await ctx.supabase
    .from(targetTable)
    .select("id, subject_id, section_id, max_marks")
    .eq("id", targetId)
    .maybeSingle();

  if (targetError || !targetRow) {
    return {
      ok: false,
      error: "Target coursework not found or you do not have access to grade it.",
    };
  }

  const mappingCheck = await assertTeacherAssignedToPairs(
    ctx,
    targetRow.subject_id,
    [targetRow.section_id],
  );
  if (!mappingCheck.ok) {
    return { ok: false, error: mappingCheck.error };
  }

  // Re-validate marks against the authoritative max_marks from the DB row.
  const boundsCheck = validateVerifyStudentSubmissionInput(
    input,
    targetRow.max_marks,
  );
  if (!boundsCheck.ok) {
    return { ok: false, error: boundsCheck.error };
  }

  const { data: studentProfile, error: studentError } = await ctx.supabase
    .from("profiles")
    .select("id, role, section_id, is_active")
    .eq("id", studentId)
    .maybeSingle();

  if (
    studentError ||
    !studentProfile ||
    studentProfile.role !== "student" ||
    !studentProfile.is_active ||
    studentProfile.section_id !== targetRow.section_id
  ) {
    return {
      ok: false,
      error:
        "Selected student does not belong to this coursework's target section.",
    };
  }

  const shouldStampVerifier = isVerifiedLikeStatus(status);
  const verifiedBy = shouldStampVerifier ? ctx.userId : null;
  const verifiedAt = shouldStampVerifier ? new Date().toISOString() : null;

  // Select-then-update/insert because `submissions` uses partial unique indexes.
  const { data: existing, error: lookupError } = await ctx.supabase
    .from("submissions")
    .select("id")
    .eq("student_id", studentId)
    .eq(targetColumn, targetId)
    .maybeSingle();

  if (lookupError) {
    return {
      ok: false,
      error: "Unable to read existing submission record. Please try again.",
    };
  }

  if (existing) {
    const { data: updated, error: updateError } = await ctx.supabase
      .from("submissions")
      .update({
        status,
        marks,
        faculty_remarks: facultyRemarks,
        verified_by: verifiedBy,
        verified_at: verifiedAt,
      })
      .eq("id", existing.id)
      .select(
        "id, status, marks, faculty_remarks, verified_by, verified_at, updated_at",
      )
      .single();

    if (updateError || !updated) {
      if (updateError?.code === "23514") {
        return {
          ok: false,
          error:
            updateError.message ||
            "Marks violate coursework maximum marks or student section integrity.",
        };
      }
      return {
        ok: false,
        error: "Could not save submission verification. Please try again.",
      };
    }

    revalidateAcademicPaths();
    return {
      ok: true,
      data: {
        id: updated.id,
        status: updated.status,
        marks: updated.marks,
        facultyRemarks: updated.faculty_remarks,
        verifiedBy: updated.verified_by,
        verifiedAt: updated.verified_at,
        updatedAt: updated.updated_at,
      },
    };
  }

  const insertPayload: Database["public"]["Tables"]["submissions"]["Insert"] =
    targetType === "assignment"
      ? {
          student_id: studentId,
          assignment_id: targetId,
          lab_experiment_id: null,
          status,
          marks,
          faculty_remarks: facultyRemarks,
          verified_by: verifiedBy,
          verified_at: verifiedAt,
        }
      : {
          student_id: studentId,
          assignment_id: null,
          lab_experiment_id: targetId,
          status,
          marks,
          faculty_remarks: facultyRemarks,
          verified_by: verifiedBy,
          verified_at: verifiedAt,
        };

  const { data: inserted, error: insertError } = await ctx.supabase
    .from("submissions")
    .insert(insertPayload)
    .select(
      "id, status, marks, faculty_remarks, verified_by, verified_at, updated_at",
    )
    .single();

  if (insertError || !inserted) {
    if (insertError?.code === "23514") {
      return {
        ok: false,
        error:
          insertError.message ||
          "Marks violate coursework maximum marks or student section integrity.",
      };
    }
    return {
      ok: false,
      error: "Could not record submission verification. Please try again.",
    };
  }

  revalidateAcademicPaths();
  return {
    ok: true,
    data: {
      id: inserted.id,
      status: inserted.status,
      marks: inserted.marks,
      facultyRemarks: inserted.faculty_remarks,
      verifiedBy: inserted.verified_by,
      verifiedAt: inserted.verified_at,
      updatedAt: inserted.updated_at,
    },
  };
}

export async function bulkVerifySubmissions(
  input: BulkVerifySubmissionsInput,
): Promise<
  TeacherActionResult<{
    updatedCount: number;
    results: Array<{ studentId: string; submission: RosterStudentSubmission }>;
  }>
> {
  const initialCheck = validateBulkVerifySubmissionsInput(input);
  if (!initialCheck.ok) {
    return { ok: false, error: initialCheck.error };
  }

  const auth = await requireTeacherActionContext();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { ctx } = auth;
  const { targetType, targetId, studentIds, status, marks, facultyRemarks } =
    initialCheck.value;

  const targetTable =
    targetType === "assignment" ? "assignments" : "lab_experiments";
  const targetColumn =
    targetType === "assignment" ? "assignment_id" : "lab_experiment_id";

  const { data: targetRow, error: targetError } = await ctx.supabase
    .from(targetTable)
    .select("id, subject_id, section_id, max_marks")
    .eq("id", targetId)
    .maybeSingle();

  if (targetError || !targetRow) {
    return {
      ok: false,
      error: "Target coursework not found or you do not have access to grade it.",
    };
  }

  const mappingCheck = await assertTeacherAssignedToPairs(
    ctx,
    targetRow.subject_id,
    [targetRow.section_id],
  );
  if (!mappingCheck.ok) {
    return { ok: false, error: mappingCheck.error };
  }

  const boundsCheck = validateBulkVerifySubmissionsInput(
    input,
    targetRow.max_marks,
  );
  if (!boundsCheck.ok) {
    return { ok: false, error: boundsCheck.error };
  }

  // Verify every selected student is an active student in the target section.
  const { data: sectionStudents, error: studentsError } = await ctx.supabase
    .from("profiles")
    .select("id")
    .eq("role", "student")
    .eq("is_active", true)
    .eq("section_id", targetRow.section_id)
    .in("id", studentIds);

  if (studentsError) {
    return {
      ok: false,
      error: "Unable to verify student section membership.",
    };
  }

  const validStudentIds = new Set((sectionStudents ?? []).map((s) => s.id));
  const invalidStudents = studentIds.filter((id) => !validStudentIds.has(id));
  if (invalidStudents.length > 0) {
    return {
      ok: false,
      error:
        "One or more selected students do not belong to the target section.",
    };
  }

  const { data: existingRows, error: existingError } = await ctx.supabase
    .from("submissions")
    .select("id, student_id, marks, faculty_remarks")
    .eq(targetColumn, targetId)
    .in("student_id", studentIds);

  if (existingError) {
    return {
      ok: false,
      error: "Unable to load existing submissions for bulk update.",
    };
  }

  const existingByStudent = new Map(
    (existingRows ?? []).map((row) => [row.student_id, row]),
  );

  const shouldStampVerifier = isVerifiedLikeStatus(status);
  const verifiedBy = shouldStampVerifier ? ctx.userId : null;
  const verifiedAt = shouldStampVerifier ? new Date().toISOString() : null;

  const toUpdateIds: string[] = [];
  const toInsertPayloads: Database["public"]["Tables"]["submissions"]["Insert"][] =
    [];

  for (const studentId of studentIds) {
    const existing = existingByStudent.get(studentId);
    if (existing) {
      toUpdateIds.push(existing.id);
    } else {
      const base = {
        student_id: studentId,
        status,
        marks: marks === undefined ? null : marks,
        faculty_remarks: facultyRemarks === undefined ? null : facultyRemarks,
        verified_by: verifiedBy,
        verified_at: verifiedAt,
      };
      toInsertPayloads.push(
        targetType === "assignment"
          ? { ...base, assignment_id: targetId, lab_experiment_id: null }
          : { ...base, assignment_id: null, lab_experiment_id: targetId },
      );
    }
  }

  const results: Array<{
    studentId: string;
    submission: RosterStudentSubmission;
  }> = [];

  if (toUpdateIds.length > 0) {
    const updatePatch: Database["public"]["Tables"]["submissions"]["Update"] = {
      status,
      verified_by: verifiedBy,
      verified_at: verifiedAt,
    };
    if (marks !== undefined) {
      updatePatch.marks = marks;
    }
    if (facultyRemarks !== undefined) {
      updatePatch.faculty_remarks = facultyRemarks;
    }

    const { data: updatedRows, error: updateError } = await ctx.supabase
      .from("submissions")
      .update(updatePatch)
      .in("id", toUpdateIds)
      .select(
        "id, student_id, status, marks, faculty_remarks, verified_by, verified_at, updated_at",
      );

    if (updateError || !updatedRows) {
      return {
        ok: false,
        error: "Could not update existing student submissions in bulk.",
      };
    }

    for (const row of updatedRows) {
      results.push({
        studentId: row.student_id,
        submission: {
          id: row.id,
          status: row.status,
          marks: row.marks,
          facultyRemarks: row.faculty_remarks,
          verifiedBy: row.verified_by,
          verifiedAt: row.verified_at,
          updatedAt: row.updated_at,
        },
      });
    }
  }

  if (toInsertPayloads.length > 0) {
    const { data: insertedRows, error: insertError } = await ctx.supabase
      .from("submissions")
      .insert(toInsertPayloads)
      .select(
        "id, student_id, status, marks, faculty_remarks, verified_by, verified_at, updated_at",
      );

    if (insertError || !insertedRows) {
      return {
        ok: false,
        error: "Could not create new student submission records in bulk.",
      };
    }

    for (const row of insertedRows) {
      results.push({
        studentId: row.student_id,
        submission: {
          id: row.id,
          status: row.status,
          marks: row.marks,
          facultyRemarks: row.faculty_remarks,
          verifiedBy: row.verified_by,
          verifiedAt: row.verified_at,
          updatedAt: row.updated_at,
        },
      });
    }
  }

  revalidateAcademicPaths();
  return {
    ok: true,
    data: {
      updatedCount: results.length,
      results,
    },
  };
}

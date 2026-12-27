"use server";

import { revalidatePath } from "next/cache";
import { isAllowedCollegeEmail } from "@/lib/auth/domain";
import {
  validateTaskProgressInput,
  type StudentTaskProgressSummary,
  type UpdateTaskProgressInput,
} from "@/lib/queries/student-helpers";
import type { Database } from "@/lib/supabase/database.types";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface TaskProgressActionResult {
  ok: boolean;
  error?: string;
  data?: StudentTaskProgressSummary;
}

/**
 * Updates ONLY the authenticated student's own personal completion record in
 * `student_task_progress`. Never touches or mutates faculty-verified `submissions`.
 */
export async function updateStudentTaskProgress(
  input: UpdateTaskProgressInput,
): Promise<TaskProgressActionResult> {
  const validated = validateTaskProgressInput(input);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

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

  if (profileError || !profile || !profile.is_active || profile.role !== "student") {
    return {
      ok: false,
      error: "Only active student accounts can update personal task progress.",
    };
  }

  const { targetType, targetId, status, personalNotes } = validated.value;
  const completedAt = status === "completed" ? new Date().toISOString() : null;
  const targetColumn =
    targetType === "assignment" ? "assignment_id" : "lab_experiment_id";

  // Lookup existing progress row first to avoid partial-unique-index ON CONFLICT limitations.
  const { data: existing, error: lookupError } = await supabase
    .from("student_task_progress")
    .select("id")
    .eq("student_id", user.id)
    .eq(targetColumn, targetId)
    .maybeSingle();

  if (lookupError) {
    return {
      ok: false,
      error: "Unable to read your current progress. Please try again.",
    };
  }

  if (existing) {
    const { data: updated, error: updateError } = await supabase
      .from("student_task_progress")
      .update({
        status,
        personal_notes: personalNotes,
        completed_at: completedAt,
      })
      .eq("id", existing.id)
      .eq("student_id", user.id)
      .select("id, status, personal_notes, completed_at, updated_at")
      .single();

    if (updateError || !updated) {
      return {
        ok: false,
        error: "Could not save your progress update. Please try again.",
      };
    }

    revalidatePath("/student");
    revalidatePath("/student/assignments");
    revalidatePath("/student/labs");
    revalidatePath("/student/submissions");

    return {
      ok: true,
      data: {
        id: updated.id,
        status: updated.status,
        personalNotes: updated.personal_notes,
        completedAt: updated.completed_at,
        updatedAt: updated.updated_at,
      },
    };
  }

  const insertPayload: Database["public"]["Tables"]["student_task_progress"]["Insert"] =
    targetType === "assignment"
      ? {
          student_id: user.id,
          assignment_id: targetId,
          lab_experiment_id: null,
          status,
          personal_notes: personalNotes,
          completed_at: completedAt,
        }
      : {
          student_id: user.id,
          assignment_id: null,
          lab_experiment_id: targetId,
          status,
          personal_notes: personalNotes,
          completed_at: completedAt,
        };

  const { data: inserted, error: insertError } = await supabase
    .from("student_task_progress")
    .insert(insertPayload)
    .select("id, status, personal_notes, completed_at, updated_at")
    .single();

  if (insertError || !inserted) {
    return {
      ok: false,
      error:
        "Could not save progress for this task. Ensure it belongs to your section.",
    };
  }

  revalidatePath("/student");
  revalidatePath("/student/assignments");
  revalidatePath("/student/labs");
  revalidatePath("/student/submissions");

  return {
    ok: true,
    data: {
      id: inserted.id,
      status: inserted.status,
      personalNotes: inserted.personal_notes,
      completedAt: inserted.completed_at,
      updatedAt: inserted.updated_at,
    },
  };
}

import { NextResponse, type NextRequest } from "next/server";
import { isAllowedCollegeEmail } from "@/lib/auth/domain";
import {
  isValidUuid,
  PRIVATE_STORAGE_BUCKET,
} from "@/lib/queries/teacher-helpers";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, private",
  Pragma: "no-cache",
  Vary: "Cookie",
} as const;

function jsonNoStore(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: NO_STORE_HEADERS,
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!hasSupabasePublicEnv()) {
    return jsonNoStore(
      { error: "Storage service is not configured for this environment." },
      503,
    );
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return jsonNoStore({ error: "Invalid attachment identifier." }, 400);
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return jsonNoStore({ error: "Authentication required." }, 401);
  }

  if (!isAllowedCollegeEmail(user.email)) {
    return jsonNoStore(
      { error: "Only @poornima.org institutional accounts are authorized." },
      403,
    );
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
    return jsonNoStore(
      { error: "Only active faculty or admin accounts can delete materials." },
      403,
    );
  }

  const { data: attachment, error: lookupError } = await supabase
    .from("attachments")
    .select("id, storage_bucket, storage_path, subject_id, section_id")
    .eq("id", id)
    .maybeSingle();

  if (lookupError || !attachment) {
    return jsonNoStore(
      { error: "Attachment not found or you do not have access to delete it." },
      404,
    );
  }

  if (attachment.storage_bucket !== PRIVATE_STORAGE_BUCKET) {
    return jsonNoStore({ error: "Unsupported storage bucket." }, 403);
  }

  if (profile.role === "teacher") {
    const { data: mapping, error: mappingError } = await supabase
      .from("teacher_subject_sections")
      .select("id")
      .eq("teacher_id", user.id)
      .eq("subject_id", attachment.subject_id)
      .eq("section_id", attachment.section_id)
      .maybeSingle();

    if (mappingError || !mapping) {
      return jsonNoStore(
        { error: "You are not assigned to manage attachments for this section." },
        403,
      );
    }
  }

  // Delete DB metadata first so a DB/RLS failure never destroys an active storage object.
  const { data: deletedRow, error: deleteError } = await supabase
    .from("attachments")
    .delete()
    .eq("id", attachment.id)
    .select("id, storage_bucket, storage_path")
    .single();

  if (deleteError || !deletedRow) {
    return jsonNoStore(
      { error: "Unable to delete attachment metadata. File was kept intact." },
      500,
    );
  }

  const { error: storageError } = await supabase.storage
    .from(deletedRow.storage_bucket)
    .remove([deletedRow.storage_path]);

  if (storageError) {
    return jsonNoStore(
      {
        deletedId: deletedRow.id,
        warning:
          "Attachment metadata removed, but storage object cleanup failed and should be retried.",
      },
      200,
    );
  }

  return jsonNoStore({ deletedId: deletedRow.id }, 200);
}

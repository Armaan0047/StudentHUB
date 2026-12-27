import { NextResponse, type NextRequest } from "next/server";
import { isAllowedCollegeEmail } from "@/lib/auth/domain";
import {
  buildPrivateAttachmentStoragePath,
  isValidTargetType,
  isValidUuid,
  PRIVATE_STORAGE_BUCKET,
  toSafeAttachment,
  validateAttachmentFileMeta,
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

function matchesMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (mimeType === "application/pdf") {
    // %PDF-
    return (
      bytes.length >= 5 &&
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46 &&
      bytes[4] === 0x2d
    );
  }
  if (mimeType === "image/jpeg") {
    // FF D8 FF
    return (
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }
  if (mimeType === "image/png") {
    // 89 50 4E 47 0D 0A 1A 0A
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === "image/webp") {
    // RIFF....WEBP
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

export async function POST(request: NextRequest) {
  if (!hasSupabasePublicEnv()) {
    return jsonNoStore(
      { error: "Storage service is not configured for this environment." },
      503,
    );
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
      { error: "Only active faculty or admin accounts can upload materials." },
      403,
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonNoStore(
      { error: "Invalid multipart form data in upload request." },
      400,
    );
  }

  const rawTargetType = formData.get("targetType");
  const rawTargetId = formData.get("targetId");
  const rawFile = formData.get("file");

  if (!isValidTargetType(rawTargetType)) {
    return jsonNoStore(
      { error: "Target type must be either assignment or lab_experiment." },
      400,
    );
  }

  if (!isValidUuid(rawTargetId)) {
    return jsonNoStore({ error: "Invalid coursework identifier." }, 400);
  }

  if (!(rawFile instanceof File)) {
    return jsonNoStore({ error: "A file must be attached to upload." }, 400);
  }

  const fileCheck = validateAttachmentFileMeta({
    fileName: rawFile.name,
    mimeType: rawFile.type,
    sizeBytes: rawFile.size,
  });

  if (!fileCheck.ok) {
    return jsonNoStore({ error: fileCheck.error }, 400);
  }

  const targetId = rawTargetId.trim();
  const targetTable =
    rawTargetType === "assignment" ? "assignments" : "lab_experiments";

  const { data: targetRow, error: targetError } = await supabase
    .from(targetTable)
    .select("id, subject_id, section_id")
    .eq("id", targetId)
    .maybeSingle();

  if (targetError || !targetRow) {
    return jsonNoStore(
      {
        error:
          "Target coursework not found or you do not have permission to attach files to it.",
      },
      404,
    );
  }

  if (profile.role === "teacher") {
    const { data: mapping, error: mappingError } = await supabase
      .from("teacher_subject_sections")
      .select("id")
      .eq("teacher_id", user.id)
      .eq("subject_id", targetRow.subject_id)
      .eq("section_id", targetRow.section_id)
      .maybeSingle();

    if (mappingError || !mapping) {
      return jsonNoStore(
        {
          error:
            "You are not assigned to this subject and section.",
        },
        403,
      );
    }
  }

  const storagePath = buildPrivateAttachmentStoragePath({
    sectionId: targetRow.section_id,
    subjectId: targetRow.subject_id,
    targetType: rawTargetType,
    targetId: targetRow.id,
    fileName: fileCheck.value.fileName,
    mimeType: fileCheck.value.mimeType,
    uniqueId: crypto.randomUUID(),
  });

  const fileBuffer = new Uint8Array(await rawFile.arrayBuffer());

  if (!matchesMagicBytes(fileBuffer, fileCheck.value.mimeType)) {
    return jsonNoStore(
      {
        error:
          "File contents do not match the declared PDF, JPEG, PNG, or WebP format.",
      },
      400,
    );
  }

  const { error: uploadError } = await supabase.storage
    .from(PRIVATE_STORAGE_BUCKET)
    .upload(storagePath, fileBuffer, {
      contentType: fileCheck.value.mimeType,
      upsert: false,
    });

  if (uploadError) {
    return jsonNoStore(
      { error: "Unable to upload file to private storage. Please try again." },
      502,
    );
  }

  const { data: inserted, error: insertError } = await supabase
    .from("attachments")
    .insert({
      storage_bucket: PRIVATE_STORAGE_BUCKET,
      storage_path: storagePath,
      file_name: fileCheck.value.fileName,
      mime_type: fileCheck.value.mimeType,
      size_bytes: fileCheck.value.sizeBytes,
      uploaded_by: user.id,
      assignment_id: rawTargetType === "assignment" ? targetRow.id : null,
      lab_experiment_id:
        rawTargetType === "lab_experiment" ? targetRow.id : null,
      section_id: targetRow.section_id,
      subject_id: targetRow.subject_id,
    })
    .select("*")
    .single();

  if (insertError || !inserted) {
    // Clean up orphaned private storage object if metadata insert fails.
    await supabase.storage.from(PRIVATE_STORAGE_BUCKET).remove([storagePath]);
    return jsonNoStore(
      {
        error:
          "File was uploaded but metadata could not be saved. Please try again.",
      },
      500,
    );
  }

  return jsonNoStore(
    {
      attachment: toSafeAttachment(inserted),
    },
    201,
  );
}

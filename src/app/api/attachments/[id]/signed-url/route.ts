import { NextResponse, type NextRequest } from "next/server";
import { isAllowedCollegeEmail } from "@/lib/auth/domain";
import { isValidUuid } from "@/lib/queries/student-helpers";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const SIGNED_URL_EXPIRES_IN_SECONDS = 60;
const PRIVATE_BUCKET_NAME = "academic-materials";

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

export async function GET(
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

  // Query via user-scoped client so PostgreSQL RLS guarantees the caller
  // (student in target section, assigned teacher, or admin) is authorized.
  const { data: attachment, error: attachmentError } = await supabase
    .from("attachments")
    .select("id, storage_bucket, storage_path, file_name, mime_type")
    .eq("id", id)
    .maybeSingle();

  if (attachmentError || !attachment) {
    return jsonNoStore(
      { error: "Attachment not found or you do not have access to it." },
      404,
    );
  }

  if (attachment.storage_bucket !== PRIVATE_BUCKET_NAME) {
    return jsonNoStore({ error: "Unsupported storage bucket." }, 403);
  }

  // Generate a short-lived signed URL using the same user-scoped client
  // so storage.objects RLS policies are also enforced.
  const { data: signedData, error: signedError } = await supabase.storage
    .from(attachment.storage_bucket)
    .createSignedUrl(attachment.storage_path, SIGNED_URL_EXPIRES_IN_SECONDS);

  if (signedError || !signedData?.signedUrl) {
    return jsonNoStore(
      { error: "Unable to generate a temporary link for this file." },
      502,
    );
  }

  return jsonNoStore(
    {
      signedUrl: signedData.signedUrl,
      fileName: attachment.file_name,
      mimeType: attachment.mime_type,
      expiresIn: SIGNED_URL_EXPIRES_IN_SECONDS,
    },
    200,
  );
}

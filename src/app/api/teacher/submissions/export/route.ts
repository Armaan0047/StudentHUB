import { NextResponse, type NextRequest } from "next/server";
import { isAllowedCollegeEmail } from "@/lib/auth/domain";
import { buildExportFilename, buildSubmissionsCsv } from "@/lib/export/csv";
import {
  assembleSectionRoster,
  isValidTargetType,
  isValidUuid,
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

export async function GET(request: NextRequest) {
  if (!hasSupabasePublicEnv()) {
    return jsonNoStore(
      { error: "Export service is not configured for this environment." },
      503,
    );
  }

  const { searchParams } = new URL(request.url);
  const rawTargetType = searchParams.get("targetType");
  const rawTargetId = searchParams.get("targetId");

  if (!isValidTargetType(rawTargetType)) {
    return jsonNoStore(
      { error: "Query parameter targetType must be assignment or lab_experiment." },
      400,
    );
  }

  if (!isValidUuid(rawTargetId)) {
    return jsonNoStore(
      { error: "Query parameter targetId must be a valid UUID." },
      400,
    );
  }

  const targetId = rawTargetId.trim();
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
      { error: "Only active faculty or admin accounts can export marks." },
      403,
    );
  }

  let subjectId: string;
  let sectionId: string;
  let title: string;
  let experimentNumber: number | null = null;
  let maxMarks: number | null = null;

  if (rawTargetType === "assignment") {
    const { data: row, error } = await supabase
      .from("assignments")
      .select("id, subject_id, section_id, title, max_marks")
      .eq("id", targetId)
      .maybeSingle();

    if (error || !row) {
      return jsonNoStore(
        { error: "Assignment not found or you do not have access to it." },
        404,
      );
    }

    subjectId = row.subject_id;
    sectionId = row.section_id;
    title = row.title;
    maxMarks = row.max_marks;
  } else {
    const { data: row, error } = await supabase
      .from("lab_experiments")
      .select("id, subject_id, section_id, experiment_number, title, max_marks")
      .eq("id", targetId)
      .maybeSingle();

    if (error || !row) {
      return jsonNoStore(
        { error: "Lab experiment not found or you do not have access to it." },
        404,
      );
    }

    subjectId = row.subject_id;
    sectionId = row.section_id;
    title = row.title;
    experimentNumber = row.experiment_number;
    maxMarks = row.max_marks;
  }

  // Explicit teacher_subject_sections authorization check (admins may export any section)
  if (profile.role === "teacher") {
    const { data: mapping, error: mappingError } = await supabase
      .from("teacher_subject_sections")
      .select("id")
      .eq("teacher_id", user.id)
      .eq("subject_id", subjectId)
      .eq("section_id", sectionId)
      .maybeSingle();

    if (mappingError || !mapping) {
      return jsonNoStore(
        {
          error:
            "You are not assigned to export submissions for this subject and section.",
        },
        403,
      );
    }
  }

  const targetColumn =
    rawTargetType === "assignment" ? "assignment_id" : "lab_experiment_id";

  const [subjectRes, sectionRes, studentsRes, submissionsRes] =
    await Promise.all([
      supabase
        .from("subjects")
        .select("code, name")
        .eq("id", subjectId)
        .maybeSingle(),
      supabase
        .from("sections")
        .select("code, display_name")
        .eq("id", sectionId)
        .maybeSingle(),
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
        .eq(targetColumn, targetId),
    ]);

  if (studentsRes.error || submissionsRes.error) {
    return jsonNoStore(
      { error: "Unable to load section roster or submissions for export." },
      500,
    );
  }

  const roster = assembleSectionRoster({
    students: studentsRes.data ?? [],
    submissions: submissionsRes.data ?? [],
    progressRows: [],
  });

  const targetMeta = {
    targetType: rawTargetType,
    title,
    experimentNumber,
    subjectCode: subjectRes.data?.code ?? "SUBJ",
    subjectName: subjectRes.data?.name ?? "Subject",
    sectionCode: sectionRes.data?.code ?? "SEC",
    sectionName: sectionRes.data?.display_name ?? "Section",
    maxMarks,
  };

  const csvBody = buildSubmissionsCsv(targetMeta, roster);
  const filename = buildExportFilename(targetMeta);

  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      ...NO_STORE_HEADERS,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

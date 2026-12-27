import {
  categorizeDeadline,
  isValidUuid,
  toSafeAttachment,
  type AssignmentRow,
  type AttachmentRow,
  type CourseworkTargetType,
  type LabExperimentRow,
  type ProgressRow,
  type SafeAttachment,
  type SectionRow,
  type SectionSummary,
  type SemesterRow,
  type SemesterSummary,
  type SubjectRow,
  type SubjectSummary,
  type SubmissionRow,
} from "@/lib/queries/student-helpers";
import type {
  Database,
  ProgressStatus,
  SubmissionStatus,
} from "@/lib/supabase/database.types";

export {
  categorizeDeadline,
  formatDateShort,
  formatDateTimeShort,
  formatFileSize,
  isValidUuid,
  toSafeAttachment,
  type CourseworkTargetType,
  type SafeAttachment,
  type SectionSummary,
  type SemesterSummary,
  type SubjectSummary,
} from "@/lib/queries/student-helpers";

export type TeacherMappingRow =
  Database["public"]["Tables"]["teacher_subject_sections"]["Row"];
export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

export const PRIVATE_STORAGE_BUCKET = "academic-materials" as const;
export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedAttachmentMimeType =
  (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number];

export const VALID_SUBMISSION_STATUSES: readonly SubmissionStatus[] = [
  "pending",
  "submitted",
  "verified",
  "needs_revision",
  "rejected",
] as const;

export const MAX_TITLE_LENGTH = 200;
export const MAX_TEXT_LENGTH = 5000;
export const MAX_REMARKS_LENGTH = 1000;
export const MAX_MARKS_VALUE = 999.99;
export const MAX_EXPERIMENT_NUMBER = 99;
export const MAX_BULK_STUDENTS = 200;

const ALLOWED_MIME_SET: ReadonlySet<string> = new Set(
  ALLOWED_ATTACHMENT_MIME_TYPES,
);
const VALID_SUBMISSION_STATUS_SET: ReadonlySet<string> = new Set(
  VALID_SUBMISSION_STATUSES,
);
const VALID_TARGET_TYPE_SET: ReadonlySet<string> = new Set<CourseworkTargetType>(
  ["assignment", "lab_experiment"],
);

const MIME_DEFAULT_EXTENSION: Record<AllowedAttachmentMimeType, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export interface TeacherMappingItem {
  id: string;
  subjectId: string;
  sectionId: string;
  subject: SubjectSummary;
  section: SectionSummary;
  semester: SemesterSummary | null;
}

export interface TeacherSubjectGroup {
  subject: SubjectSummary;
  semester: SemesterSummary | null;
  sections: SectionSummary[];
}

export interface SubmissionCountsSummary {
  totalStudents: number;
  pendingCount: number;
  submittedCount: number;
  verifiedCount: number;
  needsRevisionCount: number;
  rejectedCount: number;
  unverifiedCount: number;
}

export interface TeacherAssignmentItem {
  id: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  sectionId: string;
  sectionCode: string;
  sectionName: string;
  createdBy: string;
  title: string;
  description: string | null;
  instructions: string | null;
  dueAt: string | null;
  maxMarks: number | null;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  attachments: SafeAttachment[];
  counts: SubmissionCountsSummary;
}

export interface TeacherLabExperimentItem {
  id: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  sectionId: string;
  sectionCode: string;
  sectionName: string;
  createdBy: string;
  experimentNumber: number;
  title: string;
  aim: string | null;
  instructions: string | null;
  dueAt: string | null;
  maxMarks: number | null;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  attachments: SafeAttachment[];
  counts: SubmissionCountsSummary;
}

export interface TeacherOverviewStats {
  assignedSubjectsCount: number;
  assignedSectionsCount: number;
  assignedPairsCount: number;
  totalAssignments: number;
  publishedAssignments: number;
  draftAssignments: number;
  totalLabs: number;
  publishedLabs: number;
  draftLabs: number;
  totalStudentsAcrossSections: number;
  pendingVerificationCount: number;
  verifiedSubmissionsCount: number;
}

export interface RosterStudentSubmission {
  id: string | null;
  status: SubmissionStatus;
  marks: number | null;
  facultyRemarks: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  updatedAt: string | null;
}

export interface RosterStudentRow {
  studentId: string;
  fullName: string;
  email: string;
  rollNumber: string | null;
  sectionId: string;
  submission: RosterStudentSubmission;
  progressStatus: ProgressStatus | null;
}

export interface CreateAssignmentInput {
  subjectId: string;
  sectionIds: string[];
  title: string;
  description?: string | null;
  instructions?: string | null;
  dueAt?: string | null;
  maxMarks?: number | null;
  isPublished?: boolean;
}

export interface ValidatedCreateAssignmentInput {
  subjectId: string;
  sectionIds: string[];
  title: string;
  description: string | null;
  instructions: string | null;
  dueAt: string | null;
  maxMarks: number | null;
  isPublished: boolean;
}

export interface UpdateAssignmentInput {
  id: string;
  title: string;
  description?: string | null;
  instructions?: string | null;
  dueAt?: string | null;
  maxMarks?: number | null;
  isPublished: boolean;
}

export interface ValidatedUpdateAssignmentInput {
  id: string;
  title: string;
  description: string | null;
  instructions: string | null;
  dueAt: string | null;
  maxMarks: number | null;
  isPublished: boolean;
}

export interface CreateLabExperimentInput {
  subjectId: string;
  sectionIds: string[];
  experimentNumber: number;
  title: string;
  aim?: string | null;
  instructions?: string | null;
  dueAt?: string | null;
  maxMarks?: number | null;
  isPublished?: boolean;
}

export interface ValidatedCreateLabExperimentInput {
  subjectId: string;
  sectionIds: string[];
  experimentNumber: number;
  title: string;
  aim: string | null;
  instructions: string | null;
  dueAt: string | null;
  maxMarks: number | null;
  isPublished: boolean;
}

export interface UpdateLabExperimentInput {
  id: string;
  experimentNumber: number;
  title: string;
  aim?: string | null;
  instructions?: string | null;
  dueAt?: string | null;
  maxMarks?: number | null;
  isPublished: boolean;
}

export interface ValidatedUpdateLabExperimentInput {
  id: string;
  experimentNumber: number;
  title: string;
  aim: string | null;
  instructions: string | null;
  dueAt: string | null;
  maxMarks: number | null;
  isPublished: boolean;
}

export interface VerifyStudentSubmissionInput {
  targetType: CourseworkTargetType;
  targetId: string;
  studentId: string;
  status: SubmissionStatus;
  marks?: number | null;
  facultyRemarks?: string | null;
}

export interface ValidatedVerifyStudentSubmissionInput {
  targetType: CourseworkTargetType;
  targetId: string;
  studentId: string;
  status: SubmissionStatus;
  marks: number | null;
  facultyRemarks: string | null;
}

export interface BulkVerifySubmissionsInput {
  targetType: CourseworkTargetType;
  targetId: string;
  studentIds: string[];
  status: SubmissionStatus;
  /** `undefined` preserves each student's existing marks; `null` clears marks; number sets marks. */
  marks?: number | null;
  /** `undefined` preserves each student's existing remarks; `null` clears remarks; string sets remarks. */
  facultyRemarks?: string | null;
}

export interface ValidatedBulkVerifySubmissionsInput {
  targetType: CourseworkTargetType;
  targetId: string;
  studentIds: string[];
  status: SubmissionStatus;
  marks: number | null | undefined;
  facultyRemarks: string | null | undefined;
}

export interface AttachmentFileMeta {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export function isValidSubmissionStatus(
  value: unknown,
): value is SubmissionStatus {
  return typeof value === "string" && VALID_SUBMISSION_STATUS_SET.has(value);
}

export function isValidTargetType(
  value: unknown,
): value is CourseworkTargetType {
  return typeof value === "string" && VALID_TARGET_TYPE_SET.has(value);
}

export function isAllowedAttachmentMimeType(
  mimeType: unknown,
): mimeType is AllowedAttachmentMimeType {
  return typeof mimeType === "string" && ALLOWED_MIME_SET.has(mimeType);
}

/**
 * Sanitizes a user-supplied filename for safe storage keys.
 * Strips directory traversal segments, control characters, and unsafe symbols.
 */
export function sanitizeAttachmentFileName(
  rawName: string,
  mimeType?: string,
): string {
  const base = rawName
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    ?.replace(/[\x00-\x1f\x7f]/g, "")
    .trim() ?? "";

  const normalized = base
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9._-]/g, "")
    .replace(/\.{2,}/g, ".")
    .replace(/^[._-]+/, "")
    .replace(/[._-]+$/, "");

  const fallbackExt = isAllowedAttachmentMimeType(mimeType)
    ? MIME_DEFAULT_EXTENSION[mimeType]
    : "bin";

  if (!normalized) {
    return `attachment.${fallbackExt}`;
  }

  const maxLen = 120;
  if (normalized.length <= maxLen) {
    return normalized;
  }

  const lastDot = normalized.lastIndexOf(".");
  if (lastDot > 0 && lastDot < normalized.length - 1) {
    const ext = normalized.slice(lastDot);
    const stem = normalized.slice(0, Math.max(1, maxLen - ext.length));
    return `${stem}${ext}`;
  }

  return normalized.slice(0, maxLen);
}

export function validateAttachmentFileMeta(
  meta: AttachmentFileMeta,
):
  | { ok: true; value: { fileName: string; sanitizedName: string; mimeType: AllowedAttachmentMimeType; sizeBytes: number } }
  | { ok: false; error: string } {
  const trimmedName = meta.fileName.trim();
  if (!trimmedName) {
    return { ok: false, error: "Please choose a valid file to upload." };
  }

  if (!isAllowedAttachmentMimeType(meta.mimeType)) {
    return {
      ok: false,
      error: "Only PDF, JPEG, PNG, and WebP files are allowed.",
    };
  }

  if (
    !Number.isFinite(meta.sizeBytes) ||
    meta.sizeBytes <= 0 ||
    meta.sizeBytes > MAX_ATTACHMENT_SIZE_BYTES
  ) {
    return {
      ok: false,
      error: "File size must be between 1 byte and 10 MB.",
    };
  }

  const sanitizedName = sanitizeAttachmentFileName(trimmedName, meta.mimeType);
  return {
    ok: true,
    value: {
      fileName: trimmedName.slice(0, 180),
      sanitizedName,
      mimeType: meta.mimeType,
      sizeBytes: Math.round(meta.sizeBytes),
    },
  };
}

/**
 * Builds the private `academic-materials` storage object path matching the
 * PostgreSQL `storage.objects` RLS policy:
 * `sections/<section_id>/subjects/<subject_id>/<kind>/<item_id>/<uuid>-<sanitized_name>`
 */
export function buildPrivateAttachmentStoragePath(params: {
  sectionId: string;
  subjectId: string;
  targetType: CourseworkTargetType;
  targetId: string;
  fileName: string;
  mimeType?: string;
  uniqueId: string;
}): string {
  const kind = params.targetType === "assignment" ? "assignments" : "labs";
  const sanitized = sanitizeAttachmentFileName(params.fileName, params.mimeType);
  const safeUid = params.uniqueId.replace(/[^a-zA-Z0-9-]/g, "");
  return `sections/${params.sectionId}/subjects/${params.subjectId}/${kind}/${params.targetId}/${safeUid}-${sanitized}`;
}

function validateOptionalText(
  value: unknown,
  fieldLabel: string,
  maxLength: number,
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (value === undefined || value === null) {
    return { ok: true, value: null };
  }
  if (typeof value !== "string") {
    return { ok: false, error: `${fieldLabel} must be plain text.` };
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    return {
      ok: false,
      error: `${fieldLabel} must be ${maxLength} characters or fewer.`,
    };
  }
  return { ok: true, value: trimmed.length > 0 ? trimmed : null };
}

function validateOptionalDueAt(
  value: unknown,
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (value === undefined || value === null || value === "") {
    return { ok: true, value: null };
  }
  if (typeof value !== "string") {
    return { ok: false, error: "Due date must be a valid date/time string." };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return { ok: false, error: "Due date is not a valid date/time." };
  }
  return { ok: true, value: parsed.toISOString() };
}

function validateOptionalMaxMarks(
  value: unknown,
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (value === undefined || value === null || value === "") {
    return { ok: true, value: null };
  }
  const numeric = typeof value === "string" ? Number(value) : value;
  if (typeof numeric !== "number" || !Number.isFinite(numeric)) {
    return { ok: false, error: "Max marks must be a valid number." };
  }
  if (numeric < 0 || numeric > MAX_MARKS_VALUE) {
    return {
      ok: false,
      error: `Max marks must be between 0 and ${MAX_MARKS_VALUE}.`,
    };
  }
  return { ok: true, value: Math.round(numeric * 100) / 100 };
}

export function validateMarksValue(
  marks: unknown,
  maxMarks: number | null,
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (marks === undefined || marks === null || marks === "") {
    return { ok: true, value: null };
  }
  const numeric = typeof marks === "string" ? Number(marks) : marks;
  if (typeof numeric !== "number" || !Number.isFinite(numeric)) {
    return { ok: false, error: "Marks must be a valid number." };
  }
  if (numeric < 0) {
    return { ok: false, error: "Marks cannot be negative." };
  }
  if (numeric > MAX_MARKS_VALUE) {
    return {
      ok: false,
      error: `Marks cannot exceed ${MAX_MARKS_VALUE}.`,
    };
  }
  if (maxMarks !== null && numeric > maxMarks) {
    return {
      ok: false,
      error: `Marks (${numeric}) cannot exceed maximum marks (${maxMarks}).`,
    };
  }
  return { ok: true, value: Math.round(numeric * 100) / 100 };
}

function validateUuidList(
  value: unknown,
  fieldLabel: string,
  maxItems = 50,
): { ok: true; value: string[] } | { ok: false; error: string } {
  if (!Array.isArray(value) || value.length === 0) {
    return { ok: false, error: `Please select at least one ${fieldLabel}.` };
  }
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!isValidUuid(item)) {
      return { ok: false, error: `Invalid ${fieldLabel} identifier provided.` };
    }
    const trimmed = item.trim();
    if (!seen.has(trimmed)) {
      seen.add(trimmed);
      unique.push(trimmed);
    }
  }
  if (unique.length > maxItems) {
    return {
      ok: false,
      error: `You can select at most ${maxItems} ${fieldLabel}s at once.`,
    };
  }
  return { ok: true, value: unique };
}

export function validateCreateAssignmentInput(
  input: unknown,
):
  | { ok: true; value: ValidatedCreateAssignmentInput }
  | { ok: false; error: string } {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid assignment payload." };
  }
  const candidate = input as Record<string, unknown>;

  if (!isValidUuid(candidate.subjectId)) {
    return { ok: false, error: "Please select a valid subject." };
  }

  const sections = validateUuidList(candidate.sectionIds, "section");
  if (!sections.ok) return sections;

  if (typeof candidate.title !== "string") {
    return { ok: false, error: "Assignment title is required." };
  }
  const title = candidate.title.trim();
  if (title.length < 2 || title.length > MAX_TITLE_LENGTH) {
    return {
      ok: false,
      error: `Assignment title must be between 2 and ${MAX_TITLE_LENGTH} characters.`,
    };
  }

  const description = validateOptionalText(
    candidate.description,
    "Description",
    MAX_TEXT_LENGTH,
  );
  if (!description.ok) return description;

  const instructions = validateOptionalText(
    candidate.instructions,
    "Instructions",
    MAX_TEXT_LENGTH,
  );
  if (!instructions.ok) return instructions;

  const dueAt = validateOptionalDueAt(candidate.dueAt);
  if (!dueAt.ok) return dueAt;

  const maxMarks = validateOptionalMaxMarks(candidate.maxMarks);
  if (!maxMarks.ok) return maxMarks;

  const isPublished =
    typeof candidate.isPublished === "boolean" ? candidate.isPublished : true;

  return {
    ok: true,
    value: {
      subjectId: candidate.subjectId.trim(),
      sectionIds: sections.value,
      title,
      description: description.value,
      instructions: instructions.value,
      dueAt: dueAt.value,
      maxMarks: maxMarks.value,
      isPublished,
    },
  };
}

export function validateUpdateAssignmentInput(
  input: unknown,
):
  | { ok: true; value: ValidatedUpdateAssignmentInput }
  | { ok: false; error: string } {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid assignment update payload." };
  }
  const candidate = input as Record<string, unknown>;

  if (!isValidUuid(candidate.id)) {
    return { ok: false, error: "Invalid assignment identifier." };
  }

  if (typeof candidate.title !== "string") {
    return { ok: false, error: "Assignment title is required." };
  }
  const title = candidate.title.trim();
  if (title.length < 2 || title.length > MAX_TITLE_LENGTH) {
    return {
      ok: false,
      error: `Assignment title must be between 2 and ${MAX_TITLE_LENGTH} characters.`,
    };
  }

  const description = validateOptionalText(
    candidate.description,
    "Description",
    MAX_TEXT_LENGTH,
  );
  if (!description.ok) return description;

  const instructions = validateOptionalText(
    candidate.instructions,
    "Instructions",
    MAX_TEXT_LENGTH,
  );
  if (!instructions.ok) return instructions;

  const dueAt = validateOptionalDueAt(candidate.dueAt);
  if (!dueAt.ok) return dueAt;

  const maxMarks = validateOptionalMaxMarks(candidate.maxMarks);
  if (!maxMarks.ok) return maxMarks;

  if (typeof candidate.isPublished !== "boolean") {
    return { ok: false, error: "Publish status must be true or false." };
  }

  return {
    ok: true,
    value: {
      id: candidate.id.trim(),
      title,
      description: description.value,
      instructions: instructions.value,
      dueAt: dueAt.value,
      maxMarks: maxMarks.value,
      isPublished: candidate.isPublished,
    },
  };
}

function validateExperimentNumber(
  value: unknown,
): { ok: true; value: number } | { ok: false; error: string } {
  const numeric = typeof value === "string" ? Number(value) : value;
  if (
    typeof numeric !== "number" ||
    !Number.isInteger(numeric) ||
    numeric < 1 ||
    numeric > MAX_EXPERIMENT_NUMBER
  ) {
    return {
      ok: false,
      error: `Experiment number must be a whole number between 1 and ${MAX_EXPERIMENT_NUMBER}.`,
    };
  }
  return { ok: true, value: numeric };
}

export function validateCreateLabExperimentInput(
  input: unknown,
):
  | { ok: true; value: ValidatedCreateLabExperimentInput }
  | { ok: false; error: string } {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid lab experiment payload." };
  }
  const candidate = input as Record<string, unknown>;

  if (!isValidUuid(candidate.subjectId)) {
    return { ok: false, error: "Please select a valid lab subject." };
  }

  const sections = validateUuidList(candidate.sectionIds, "section");
  if (!sections.ok) return sections;

  const experimentNumber = validateExperimentNumber(candidate.experimentNumber);
  if (!experimentNumber.ok) return experimentNumber;

  if (typeof candidate.title !== "string") {
    return { ok: false, error: "Experiment title is required." };
  }
  const title = candidate.title.trim();
  if (title.length < 2 || title.length > MAX_TITLE_LENGTH) {
    return {
      ok: false,
      error: `Experiment title must be between 2 and ${MAX_TITLE_LENGTH} characters.`,
    };
  }

  const aim = validateOptionalText(candidate.aim, "Aim", MAX_TEXT_LENGTH);
  if (!aim.ok) return aim;

  const instructions = validateOptionalText(
    candidate.instructions,
    "Instructions",
    MAX_TEXT_LENGTH,
  );
  if (!instructions.ok) return instructions;

  const dueAt = validateOptionalDueAt(candidate.dueAt);
  if (!dueAt.ok) return dueAt;

  const maxMarks = validateOptionalMaxMarks(candidate.maxMarks);
  if (!maxMarks.ok) return maxMarks;

  const isPublished =
    typeof candidate.isPublished === "boolean" ? candidate.isPublished : true;

  return {
    ok: true,
    value: {
      subjectId: candidate.subjectId.trim(),
      sectionIds: sections.value,
      experimentNumber: experimentNumber.value,
      title,
      aim: aim.value,
      instructions: instructions.value,
      dueAt: dueAt.value,
      maxMarks: maxMarks.value,
      isPublished,
    },
  };
}

export function validateUpdateLabExperimentInput(
  input: unknown,
):
  | { ok: true; value: ValidatedUpdateLabExperimentInput }
  | { ok: false; error: string } {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid lab experiment update payload." };
  }
  const candidate = input as Record<string, unknown>;

  if (!isValidUuid(candidate.id)) {
    return { ok: false, error: "Invalid lab experiment identifier." };
  }

  const experimentNumber = validateExperimentNumber(candidate.experimentNumber);
  if (!experimentNumber.ok) return experimentNumber;

  if (typeof candidate.title !== "string") {
    return { ok: false, error: "Experiment title is required." };
  }
  const title = candidate.title.trim();
  if (title.length < 2 || title.length > MAX_TITLE_LENGTH) {
    return {
      ok: false,
      error: `Experiment title must be between 2 and ${MAX_TITLE_LENGTH} characters.`,
    };
  }

  const aim = validateOptionalText(candidate.aim, "Aim", MAX_TEXT_LENGTH);
  if (!aim.ok) return aim;

  const instructions = validateOptionalText(
    candidate.instructions,
    "Instructions",
    MAX_TEXT_LENGTH,
  );
  if (!instructions.ok) return instructions;

  const dueAt = validateOptionalDueAt(candidate.dueAt);
  if (!dueAt.ok) return dueAt;

  const maxMarks = validateOptionalMaxMarks(candidate.maxMarks);
  if (!maxMarks.ok) return maxMarks;

  if (typeof candidate.isPublished !== "boolean") {
    return { ok: false, error: "Publish status must be true or false." };
  }

  return {
    ok: true,
    value: {
      id: candidate.id.trim(),
      experimentNumber: experimentNumber.value,
      title,
      aim: aim.value,
      instructions: instructions.value,
      dueAt: dueAt.value,
      maxMarks: maxMarks.value,
      isPublished: candidate.isPublished,
    },
  };
}

export function validateVerifyStudentSubmissionInput(
  input: unknown,
  maxMarks: number | null = null,
):
  | { ok: true; value: ValidatedVerifyStudentSubmissionInput }
  | { ok: false; error: string } {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid submission verification payload." };
  }
  const candidate = input as Record<string, unknown>;

  if (!isValidTargetType(candidate.targetType)) {
    return {
      ok: false,
      error: "Target type must be either assignment or lab_experiment.",
    };
  }

  if (!isValidUuid(candidate.targetId)) {
    return { ok: false, error: "Invalid coursework identifier." };
  }

  if (!isValidUuid(candidate.studentId)) {
    return { ok: false, error: "Invalid student identifier." };
  }

  if (!isValidSubmissionStatus(candidate.status)) {
    return {
      ok: false,
      error:
        "Status must be pending, submitted, verified, needs_revision, or rejected.",
    };
  }

  const marks = validateMarksValue(candidate.marks, maxMarks);
  if (!marks.ok) return marks;

  const remarks = validateOptionalText(
    candidate.facultyRemarks,
    "Faculty remarks",
    MAX_REMARKS_LENGTH,
  );
  if (!remarks.ok) return remarks;

  return {
    ok: true,
    value: {
      targetType: candidate.targetType,
      targetId: candidate.targetId.trim(),
      studentId: candidate.studentId.trim(),
      status: candidate.status,
      marks: marks.value,
      facultyRemarks: remarks.value,
    },
  };
}

export function validateBulkVerifySubmissionsInput(
  input: unknown,
  maxMarks: number | null = null,
):
  | { ok: true; value: ValidatedBulkVerifySubmissionsInput }
  | { ok: false; error: string } {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid bulk verification payload." };
  }
  const candidate = input as Record<string, unknown>;

  if (!isValidTargetType(candidate.targetType)) {
    return {
      ok: false,
      error: "Target type must be either assignment or lab_experiment.",
    };
  }

  if (!isValidUuid(candidate.targetId)) {
    return { ok: false, error: "Invalid coursework identifier." };
  }

  const students = validateUuidList(
    candidate.studentIds,
    "student",
    MAX_BULK_STUDENTS,
  );
  if (!students.ok) return students;

  if (!isValidSubmissionStatus(candidate.status)) {
    return {
      ok: false,
      error:
        "Status must be pending, submitted, verified, needs_revision, or rejected.",
    };
  }

  let validatedMarks: number | null | undefined = undefined;
  if (candidate.marks !== undefined) {
    const marks = validateMarksValue(candidate.marks, maxMarks);
    if (!marks.ok) return marks;
    validatedMarks = marks.value;
  }

  let validatedRemarks: string | null | undefined = undefined;
  if (candidate.facultyRemarks !== undefined) {
    const remarks = validateOptionalText(
      candidate.facultyRemarks,
      "Faculty remarks",
      MAX_REMARKS_LENGTH,
    );
    if (!remarks.ok) return remarks;
    validatedRemarks = remarks.value;
  }

  return {
    ok: true,
    value: {
      targetType: candidate.targetType,
      targetId: candidate.targetId.trim(),
      studentIds: students.value,
      status: candidate.status,
      marks: validatedMarks,
      facultyRemarks: validatedRemarks,
    },
  };
}

export function isVerifiedLikeStatus(status: SubmissionStatus): boolean {
  return (
    status === "verified" ||
    status === "needs_revision" ||
    status === "rejected"
  );
}

export function groupTeacherMappingsBySubject(
  mappings: TeacherMappingItem[],
): TeacherSubjectGroup[] {
  const map = new Map<string, TeacherSubjectGroup>();

  for (const mapping of mappings) {
    const existing = map.get(mapping.subjectId);
    if (existing) {
      if (!existing.sections.some((s) => s.id === mapping.sectionId)) {
        existing.sections.push(mapping.section);
      }
    } else {
      map.set(mapping.subjectId, {
        subject: mapping.subject,
        semester: mapping.semester,
        sections: [mapping.section],
      });
    }
  }

  return Array.from(map.values())
    .map((group) => ({
      ...group,
      sections: [...group.sections].sort((a, b) =>
        a.code.localeCompare(b.code),
      ),
    }))
    .sort((a, b) => a.subject.code.localeCompare(b.subject.code));
}

export function computeSubmissionCounts(
  sectionStudentIds: readonly string[],
  submissions: readonly SubmissionRow[],
): SubmissionCountsSummary {
  const byStudent = new Map<string, SubmissionStatus>();
  for (const sub of submissions) {
    byStudent.set(sub.student_id, sub.status);
  }

  let pendingCount = 0;
  let submittedCount = 0;
  let verifiedCount = 0;
  let needsRevisionCount = 0;
  let rejectedCount = 0;

  for (const studentId of sectionStudentIds) {
    const status = byStudent.get(studentId) ?? "pending";
    switch (status) {
      case "pending":
        pendingCount += 1;
        break;
      case "submitted":
        submittedCount += 1;
        break;
      case "verified":
        verifiedCount += 1;
        break;
      case "needs_revision":
        needsRevisionCount += 1;
        break;
      case "rejected":
        rejectedCount += 1;
        break;
    }
  }

  const totalStudents = sectionStudentIds.length;
  return {
    totalStudents,
    pendingCount,
    submittedCount,
    verifiedCount,
    needsRevisionCount,
    rejectedCount,
    unverifiedCount: totalStudents - verifiedCount,
  };
}

export function assembleTeacherAssignments(params: {
  assignments: AssignmentRow[];
  subjects: SubjectRow[];
  sections: SectionRow[];
  attachments: AttachmentRow[];
  submissions: SubmissionRow[];
  studentsBySection: Map<string, string[]>;
}): TeacherAssignmentItem[] {
  const subjectById = new Map(params.subjects.map((s) => [s.id, s]));
  const sectionById = new Map(params.sections.map((s) => [s.id, s]));

  const attachmentsByAssignment = new Map<string, SafeAttachment[]>();
  for (const att of params.attachments) {
    if (!att.assignment_id) continue;
    const list = attachmentsByAssignment.get(att.assignment_id) ?? [];
    list.push(toSafeAttachment(att));
    attachmentsByAssignment.set(att.assignment_id, list);
  }

  const submissionsByAssignment = new Map<string, SubmissionRow[]>();
  for (const sub of params.submissions) {
    if (!sub.assignment_id) continue;
    const list = submissionsByAssignment.get(sub.assignment_id) ?? [];
    list.push(sub);
    submissionsByAssignment.set(sub.assignment_id, list);
  }

  return params.assignments.map((row) => {
    const subject = subjectById.get(row.subject_id);
    const section = sectionById.get(row.section_id);
    const sectionStudents = params.studentsBySection.get(row.section_id) ?? [];
    const itemSubs = submissionsByAssignment.get(row.id) ?? [];

    return {
      id: row.id,
      subjectId: row.subject_id,
      subjectCode: subject?.code ?? "SUBJ",
      subjectName: subject?.name ?? "Unknown Subject",
      sectionId: row.section_id,
      sectionCode: section?.code ?? "SEC",
      sectionName: section?.display_name ?? "Unknown Section",
      createdBy: row.created_by,
      title: row.title,
      description: row.description,
      instructions: row.instructions,
      dueAt: row.due_at,
      maxMarks: row.max_marks,
      isPublished: row.is_published,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      attachments: attachmentsByAssignment.get(row.id) ?? [],
      counts: computeSubmissionCounts(sectionStudents, itemSubs),
    };
  });
}

export function assembleTeacherLabExperiments(params: {
  labs: LabExperimentRow[];
  subjects: SubjectRow[];
  sections: SectionRow[];
  attachments: AttachmentRow[];
  submissions: SubmissionRow[];
  studentsBySection: Map<string, string[]>;
}): TeacherLabExperimentItem[] {
  const subjectById = new Map(params.subjects.map((s) => [s.id, s]));
  const sectionById = new Map(params.sections.map((s) => [s.id, s]));

  const attachmentsByLab = new Map<string, SafeAttachment[]>();
  for (const att of params.attachments) {
    if (!att.lab_experiment_id) continue;
    const list = attachmentsByLab.get(att.lab_experiment_id) ?? [];
    list.push(toSafeAttachment(att));
    attachmentsByLab.set(att.lab_experiment_id, list);
  }

  const submissionsByLab = new Map<string, SubmissionRow[]>();
  for (const sub of params.submissions) {
    if (!sub.lab_experiment_id) continue;
    const list = submissionsByLab.get(sub.lab_experiment_id) ?? [];
    list.push(sub);
    submissionsByLab.set(sub.lab_experiment_id, list);
  }

  return [...params.labs]
    .sort((a, b) => {
      const codeA = subjectById.get(a.subject_id)?.code ?? "";
      const codeB = subjectById.get(b.subject_id)?.code ?? "";
      if (codeA !== codeB) return codeA.localeCompare(codeB);
      const secA = sectionById.get(a.section_id)?.code ?? "";
      const secB = sectionById.get(b.section_id)?.code ?? "";
      if (secA !== secB) return secA.localeCompare(secB);
      return a.experiment_number - b.experiment_number;
    })
    .map((row) => {
      const subject = subjectById.get(row.subject_id);
      const section = sectionById.get(row.section_id);
      const sectionStudents =
        params.studentsBySection.get(row.section_id) ?? [];
      const itemSubs = submissionsByLab.get(row.id) ?? [];

      return {
        id: row.id,
        subjectId: row.subject_id,
        subjectCode: subject?.code ?? "LAB",
        subjectName: subject?.name ?? "Laboratory",
        sectionId: row.section_id,
        sectionCode: section?.code ?? "SEC",
        sectionName: section?.display_name ?? "Unknown Section",
        createdBy: row.created_by,
        experimentNumber: row.experiment_number,
        title: row.title,
        aim: row.aim,
        instructions: row.instructions,
        dueAt: row.due_at,
        maxMarks: row.max_marks,
        isPublished: row.is_published,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        attachments: attachmentsByLab.get(row.id) ?? [],
        counts: computeSubmissionCounts(sectionStudents, itemSubs),
      };
    });
}

export function assembleSectionRoster(params: {
  students: Pick<
    ProfileRow,
    "id" | "full_name" | "email" | "roll_number" | "section_id"
  >[];
  submissions: SubmissionRow[];
  progressRows?: ProgressRow[];
}): RosterStudentRow[] {
  const submissionByStudent = new Map<string, SubmissionRow>();
  for (const sub of params.submissions) {
    submissionByStudent.set(sub.student_id, sub);
  }

  const progressByStudent = new Map<string, ProgressStatus>();
  for (const prog of params.progressRows ?? []) {
    progressByStudent.set(prog.student_id, prog.status);
  }

  return [...params.students]
    .sort((a, b) => {
      const rollA = a.roll_number ?? "";
      const rollB = b.roll_number ?? "";
      if (rollA && rollB && rollA !== rollB) {
        return rollA.localeCompare(rollB);
      }
      if (rollA && !rollB) return -1;
      if (!rollA && rollB) return 1;
      return a.full_name.localeCompare(b.full_name);
    })
    .map((student) => {
      const sub = submissionByStudent.get(student.id);
      return {
        studentId: student.id,
        fullName: student.full_name,
        email: student.email,
        rollNumber: student.roll_number,
        sectionId: student.section_id ?? "",
        submission: {
          id: sub?.id ?? null,
          status: sub?.status ?? "pending",
          marks: sub?.marks ?? null,
          facultyRemarks: sub?.faculty_remarks ?? null,
          verifiedBy: sub?.verified_by ?? null,
          verifiedAt: sub?.verified_at ?? null,
          updatedAt: sub?.updated_at ?? null,
        },
        progressStatus: progressByStudent.get(student.id) ?? null,
      };
    });
}

export function computeTeacherOverviewStats(params: {
  mappings: TeacherMappingItem[];
  assignments: TeacherAssignmentItem[];
  labs: TeacherLabExperimentItem[];
  totalStudentsAcrossSections: number;
}): TeacherOverviewStats {
  const subjectIds = new Set(params.mappings.map((m) => m.subjectId));
  const sectionIds = new Set(params.mappings.map((m) => m.sectionId));

  let publishedAssignments = 0;
  let draftAssignments = 0;
  let publishedLabs = 0;
  let draftLabs = 0;
  let pendingVerificationCount = 0;
  let verifiedSubmissionsCount = 0;

  for (const item of params.assignments) {
    if (item.isPublished) {
      publishedAssignments += 1;
      pendingVerificationCount += item.counts.unverifiedCount;
      verifiedSubmissionsCount += item.counts.verifiedCount;
    } else {
      draftAssignments += 1;
    }
  }

  for (const item of params.labs) {
    if (item.isPublished) {
      publishedLabs += 1;
      pendingVerificationCount += item.counts.unverifiedCount;
      verifiedSubmissionsCount += item.counts.verifiedCount;
    } else {
      draftLabs += 1;
    }
  }

  return {
    assignedSubjectsCount: subjectIds.size,
    assignedSectionsCount: sectionIds.size,
    assignedPairsCount: params.mappings.length,
    totalAssignments: params.assignments.length,
    publishedAssignments,
    draftAssignments,
    totalLabs: params.labs.length,
    publishedLabs,
    draftLabs,
    totalStudentsAcrossSections: params.totalStudentsAcrossSections,
    pendingVerificationCount,
    verifiedSubmissionsCount,
  };
}

export function toSectionSummary(row: SectionRow): SectionSummary {
  return {
    id: row.id,
    code: row.code,
    branch: row.branch,
    displayName: row.display_name,
    semesterId: row.semester_id,
  };
}

export function toSubjectSummary(row: SubjectRow): SubjectSummary {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    subjectType: row.subject_type,
    credits: row.credits,
  };
}

export function toSemesterSummary(row: SemesterRow): SemesterSummary {
  return {
    id: row.id,
    academicYear: row.academic_year,
    yearOfStudy: row.year_of_study,
    semesterNumber: row.semester_number,
    name: row.name,
    isActive: row.is_active,
  };
}

export interface TeacherSectionAnalytics {
  sectionId: string;
  sectionCode: string;
  sectionName: string;
  publishedItems: number;
  verifiedCount: number;
  pendingCount: number;
  expectedCount: number;
  verificationRate: number;
}

export interface TeacherAnalyticsSummary {
  totalPublishedItems: number;
  totalExpectedSubmissions: number;
  totalVerifiedSubmissions: number;
  totalPendingSubmissions: number;
  overallVerificationRate: number;
  overdueCount: number;
  dueSoonCount: number;
  upcomingCount: number;
  sectionBreakdown: TeacherSectionAnalytics[];
}

/**
 * Computes concise completion, verification rate, and deadline health analytics
 * across a teacher's published assignments and lab experiments.
 */
export function computeTeacherAnalytics(params: {
  assignments: TeacherAssignmentItem[];
  labs: TeacherLabExperimentItem[];
  now?: Date;
}): TeacherAnalyticsSummary {
  const now = params.now ?? new Date();
  const publishedItems: Array<{
    sectionId: string;
    sectionCode: string;
    sectionName: string;
    dueAt: string | null;
    counts: SubmissionCountsSummary;
  }> = [
    ...params.assignments.filter((a) => a.isPublished),
    ...params.labs.filter((l) => l.isPublished),
  ];

  let totalExpectedSubmissions = 0;
  let totalVerifiedSubmissions = 0;
  let totalPendingSubmissions = 0;
  let overdueCount = 0;
  let dueSoonCount = 0;
  let upcomingCount = 0;

  const bySection = new Map<
    string,
    {
      sectionId: string;
      sectionCode: string;
      sectionName: string;
      publishedItems: number;
      verifiedCount: number;
      pendingCount: number;
      expectedCount: number;
    }
  >();

  for (const item of publishedItems) {
    const expected = item.counts.totalStudents;
    const verified = item.counts.verifiedCount;
    const pending = item.counts.unverifiedCount;

    totalExpectedSubmissions += expected;
    totalVerifiedSubmissions += verified;
    totalPendingSubmissions += pending;

    const deadline = categorizeDeadline(item.dueAt, now);
    if (deadline.category === "overdue" && pending > 0) {
      overdueCount += 1;
    } else if (deadline.category === "due_soon") {
      dueSoonCount += 1;
    } else if (deadline.category === "upcoming") {
      upcomingCount += 1;
    }

    const existing = bySection.get(item.sectionId) ?? {
      sectionId: item.sectionId,
      sectionCode: item.sectionCode,
      sectionName: item.sectionName,
      publishedItems: 0,
      verifiedCount: 0,
      pendingCount: 0,
      expectedCount: 0,
    };

    existing.publishedItems += 1;
    existing.verifiedCount += verified;
    existing.pendingCount += pending;
    existing.expectedCount += expected;
    bySection.set(item.sectionId, existing);
  }

  const sectionBreakdown: TeacherSectionAnalytics[] = Array.from(
    bySection.values(),
  )
    .map((sec) => ({
      ...sec,
      verificationRate:
        sec.expectedCount > 0
          ? Math.round((sec.verifiedCount / sec.expectedCount) * 100)
          : 0,
    }))
    .sort((a, b) => a.sectionCode.localeCompare(b.sectionCode));

  const overallVerificationRate =
    totalExpectedSubmissions > 0
      ? Math.round((totalVerifiedSubmissions / totalExpectedSubmissions) * 100)
      : 0;

  return {
    totalPublishedItems: publishedItems.length,
    totalExpectedSubmissions,
    totalVerifiedSubmissions,
    totalPendingSubmissions,
    overallVerificationRate,
    overdueCount,
    dueSoonCount,
    upcomingCount,
    sectionBreakdown,
  };
}

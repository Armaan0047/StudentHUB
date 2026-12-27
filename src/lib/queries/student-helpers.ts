import type {
  Database,
  ProgressStatus,
  SubmissionStatus,
  SubjectType,
} from "@/lib/supabase/database.types";

export type SemesterRow = Database["public"]["Tables"]["semesters"]["Row"];
export type SectionRow = Database["public"]["Tables"]["sections"]["Row"];
export type SubjectRow = Database["public"]["Tables"]["subjects"]["Row"];
export type AssignmentRow = Database["public"]["Tables"]["assignments"]["Row"];
export type LabExperimentRow =
  Database["public"]["Tables"]["lab_experiments"]["Row"];
export type AttachmentRow = Database["public"]["Tables"]["attachments"]["Row"];
export type ProgressRow =
  Database["public"]["Tables"]["student_task_progress"]["Row"];
export type SubmissionRow = Database["public"]["Tables"]["submissions"]["Row"];

export type DeadlineCategory =
  | "overdue"
  | "due_soon"
  | "upcoming"
  | "no_deadline";

export interface DeadlineMeta {
  category: DeadlineCategory;
  label: string;
  formattedDate: string | null;
  relativeText: string;
}

/**
 * Safe client-facing attachment metadata.
 * Raw `storage_path` and `storage_bucket` are intentionally omitted so private
 * bucket keys are never leaked to client components.
 */
export interface SafeAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  isImage: boolean;
  isPdf: boolean;
}

export interface StudentTaskProgressSummary {
  id: string | null;
  status: ProgressStatus;
  personalNotes: string | null;
  completedAt: string | null;
  updatedAt: string | null;
}

export interface StudentSubmissionSummary {
  id: string;
  status: SubmissionStatus;
  marks: number | null;
  facultyRemarks: string | null;
  verifiedAt: string | null;
  updatedAt: string;
}

export interface SubjectSummary {
  id: string;
  code: string;
  name: string;
  subjectType: SubjectType;
  credits: number;
}

export interface SectionSummary {
  id: string;
  code: string;
  branch: string;
  displayName: string;
  semesterId: string;
}

export interface SemesterSummary {
  id: string;
  academicYear: string;
  yearOfStudy: number;
  semesterNumber: number;
  name: string;
  isActive: boolean;
}

export interface StudentAssignmentItem {
  id: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  title: string;
  description: string | null;
  instructions: string | null;
  dueAt: string | null;
  maxMarks: number | null;
  createdAt: string;
  attachments: SafeAttachment[];
  progress: StudentTaskProgressSummary;
  submission: StudentSubmissionSummary | null;
}

export interface StudentLabExperimentItem {
  id: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  experimentNumber: number;
  title: string;
  aim: string | null;
  instructions: string | null;
  dueAt: string | null;
  maxMarks: number | null;
  createdAt: string;
  attachments: SafeAttachment[];
  progress: StudentTaskProgressSummary;
  submission: StudentSubmissionSummary | null;
}

export type CourseworkTargetType = "assignment" | "lab_experiment";

export interface UpcomingDeadlineItem {
  id: string;
  targetType: CourseworkTargetType;
  title: string;
  subtitle: string;
  subjectCode: string;
  subjectName: string;
  dueAt: string;
  deadline: DeadlineMeta;
  progressStatus: ProgressStatus;
  submissionStatus: SubmissionStatus | null;
  href: string;
}

export interface ConsolidatedSubmissionItem {
  id: string;
  targetType: CourseworkTargetType;
  targetId: string;
  title: string;
  experimentNumber: number | null;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  dueAt: string | null;
  maxMarks: number | null;
  submissionStatus: SubmissionStatus;
  marks: number | null;
  facultyRemarks: string | null;
  verifiedAt: string | null;
  updatedAt: string;
  progressStatus: ProgressStatus;
}

export interface CompletionSummary {
  totalTasks: number;
  completedCount: number;
  inProgressCount: number;
  notStartedCount: number;
  completionPercent: number;
  assignmentsTotal: number;
  assignmentsCompleted: number;
  labsTotal: number;
  labsCompleted: number;
  verifiedSubmissionsCount: number;
  needsAttentionCount: number;
}

export interface UpdateTaskProgressInput {
  targetType: CourseworkTargetType;
  targetId: string;
  status: ProgressStatus;
  personalNotes?: string | null;
}

export interface ValidatedTaskProgressInput {
  targetType: CourseworkTargetType;
  targetId: string;
  status: ProgressStatus;
  personalNotes: string | null;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_PROGRESS_STATUSES: ReadonlySet<string> = new Set<ProgressStatus>([
  "not_started",
  "in_progress",
  "completed",
]);

const VALID_TARGET_TYPES: ReadonlySet<string> = new Set<CourseworkTargetType>([
  "assignment",
  "lab_experiment",
]);

export const MAX_PERSONAL_NOTES_LENGTH = 1000;
export const DUE_SOON_WINDOW_HOURS = 72;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function isValidProgressStatus(value: unknown): value is ProgressStatus {
  return typeof value === "string" && VALID_PROGRESS_STATUSES.has(value);
}

export function validateTaskProgressInput(
  input: unknown,
):
  | { ok: true; value: ValidatedTaskProgressInput }
  | { ok: false; error: string } {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid progress payload." };
  }

  const candidate = input as Record<string, unknown>;

  if (
    typeof candidate.targetType !== "string" ||
    !VALID_TARGET_TYPES.has(candidate.targetType)
  ) {
    return {
      ok: false,
      error: "Task type must be either assignment or lab_experiment.",
    };
  }

  if (!isValidUuid(candidate.targetId)) {
    return { ok: false, error: "Invalid task identifier." };
  }

  if (!isValidProgressStatus(candidate.status)) {
    return {
      ok: false,
      error: "Status must be not_started, in_progress, or completed.",
    };
  }

  let normalizedNotes: string | null = null;
  if (candidate.personalNotes !== undefined && candidate.personalNotes !== null) {
    if (typeof candidate.personalNotes !== "string") {
      return { ok: false, error: "Personal notes must be plain text." };
    }
    const trimmed = candidate.personalNotes.trim();
    if (trimmed.length > MAX_PERSONAL_NOTES_LENGTH) {
      return {
        ok: false,
        error: `Personal notes must be ${MAX_PERSONAL_NOTES_LENGTH} characters or fewer.`,
      };
    }
    normalizedNotes = trimmed.length > 0 ? trimmed : null;
  }

  return {
    ok: true,
    value: {
      targetType: candidate.targetType as CourseworkTargetType,
      targetId: candidate.targetId.trim(),
      status: candidate.status,
      personalNotes: normalizedNotes,
    },
  };
}

export function formatDateShort(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTimeShort(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function categorizeDeadline(
  dueAt: string | null,
  now: Date = new Date(),
): DeadlineMeta {
  if (!dueAt) {
    return {
      category: "no_deadline",
      label: "No deadline",
      formattedDate: null,
      relativeText: "Self-paced",
    };
  }

  const dueDate = new Date(dueAt);
  if (Number.isNaN(dueDate.getTime())) {
    return {
      category: "no_deadline",
      label: "No deadline",
      formattedDate: null,
      relativeText: "Date unavailable",
    };
  }

  const diffMs = dueDate.getTime() - now.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  const formattedDate = formatDateTimeShort(dueAt);

  if (diffMs < 0) {
    const overdueDays = Math.max(1, Math.ceil(Math.abs(diffHours) / 24));
    return {
      category: "overdue",
      label: "Overdue",
      formattedDate,
      relativeText:
        overdueDays === 1 ? "1 day overdue" : `${overdueDays} days overdue`,
    };
  }

  if (diffHours <= DUE_SOON_WINDOW_HOURS) {
    if (diffHours < 24) {
      const hoursLeft = Math.max(1, Math.ceil(diffHours));
      return {
        category: "due_soon",
        label: "Due soon",
        formattedDate,
        relativeText:
          hoursLeft === 1 ? "Due in 1 hour" : `Due in ${hoursLeft} hours`,
      };
    }
    const daysLeft = Math.ceil(diffHours / 24);
    return {
      category: "due_soon",
      label: "Due soon",
      formattedDate,
      relativeText: daysLeft === 1 ? "Due tomorrow" : `Due in ${daysLeft} days`,
    };
  }

  const daysLeft = Math.ceil(diffHours / 24);
  return {
    category: "upcoming",
    label: "Upcoming",
    formattedDate,
    relativeText: `Due in ${daysLeft} days`,
  };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function toSafeAttachment(row: AttachmentRow): SafeAttachment {
  return {
    id: row.id,
    fileName: row.file_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    createdAt: row.created_at,
    isImage: row.mime_type.startsWith("image/"),
    isPdf: row.mime_type === "application/pdf",
  };
}

function defaultProgress(): StudentTaskProgressSummary {
  return {
    id: null,
    status: "not_started",
    personalNotes: null,
    completedAt: null,
    updatedAt: null,
  };
}

function toProgressSummary(row: ProgressRow | undefined): StudentTaskProgressSummary {
  if (!row) return defaultProgress();
  return {
    id: row.id,
    status: row.status,
    personalNotes: row.personal_notes,
    completedAt: row.completed_at,
    updatedAt: row.updated_at,
  };
}

function toSubmissionSummary(
  row: SubmissionRow | undefined,
): StudentSubmissionSummary | null {
  if (!row) return null;
  return {
    id: row.id,
    status: row.status,
    marks: row.marks,
    facultyRemarks: row.faculty_remarks,
    verifiedAt: row.verified_at,
    updatedAt: row.updated_at,
  };
}

export function assembleStudentAssignments(params: {
  assignments: AssignmentRow[];
  subjects: SubjectRow[];
  attachments: AttachmentRow[];
  progressRows: ProgressRow[];
  submissions: SubmissionRow[];
}): StudentAssignmentItem[] {
  const subjectById = new Map(params.subjects.map((s) => [s.id, s]));
  const attachmentsByAssignment = new Map<string, SafeAttachment[]>();

  for (const attachment of params.attachments) {
    if (!attachment.assignment_id) continue;
    const list = attachmentsByAssignment.get(attachment.assignment_id) ?? [];
    list.push(toSafeAttachment(attachment));
    attachmentsByAssignment.set(attachment.assignment_id, list);
  }

  const progressByAssignment = new Map<string, ProgressRow>();
  for (const row of params.progressRows) {
    if (row.assignment_id) {
      progressByAssignment.set(row.assignment_id, row);
    }
  }

  const submissionByAssignment = new Map<string, SubmissionRow>();
  for (const row of params.submissions) {
    if (row.assignment_id) {
      submissionByAssignment.set(row.assignment_id, row);
    }
  }

  return params.assignments.map((assignment) => {
    const subject = subjectById.get(assignment.subject_id);
    return {
      id: assignment.id,
      subjectId: assignment.subject_id,
      subjectCode: subject?.code ?? "SUBJ",
      subjectName: subject?.name ?? "Unknown Subject",
      title: assignment.title,
      description: assignment.description,
      instructions: assignment.instructions,
      dueAt: assignment.due_at,
      maxMarks: assignment.max_marks,
      createdAt: assignment.created_at,
      attachments: attachmentsByAssignment.get(assignment.id) ?? [],
      progress: toProgressSummary(progressByAssignment.get(assignment.id)),
      submission: toSubmissionSummary(submissionByAssignment.get(assignment.id)),
    };
  });
}

export function assembleStudentLabExperiments(params: {
  labs: LabExperimentRow[];
  subjects: SubjectRow[];
  attachments: AttachmentRow[];
  progressRows: ProgressRow[];
  submissions: SubmissionRow[];
}): StudentLabExperimentItem[] {
  const subjectById = new Map(params.subjects.map((s) => [s.id, s]));
  const attachmentsByLab = new Map<string, SafeAttachment[]>();

  for (const attachment of params.attachments) {
    if (!attachment.lab_experiment_id) continue;
    const list = attachmentsByLab.get(attachment.lab_experiment_id) ?? [];
    list.push(toSafeAttachment(attachment));
    attachmentsByLab.set(attachment.lab_experiment_id, list);
  }

  const progressByLab = new Map<string, ProgressRow>();
  for (const row of params.progressRows) {
    if (row.lab_experiment_id) {
      progressByLab.set(row.lab_experiment_id, row);
    }
  }

  const submissionByLab = new Map<string, SubmissionRow>();
  for (const row of params.submissions) {
    if (row.lab_experiment_id) {
      submissionByLab.set(row.lab_experiment_id, row);
    }
  }

  return [...params.labs]
    .sort((a, b) => {
      if (a.subject_id !== b.subject_id) {
        const nameA = subjectById.get(a.subject_id)?.code ?? "";
        const nameB = subjectById.get(b.subject_id)?.code ?? "";
        return nameA.localeCompare(nameB);
      }
      return a.experiment_number - b.experiment_number;
    })
    .map((lab) => {
      const subject = subjectById.get(lab.subject_id);
      return {
        id: lab.id,
        subjectId: lab.subject_id,
        subjectCode: subject?.code ?? "LAB",
        subjectName: subject?.name ?? "Laboratory",
        experimentNumber: lab.experiment_number,
        title: lab.title,
        aim: lab.aim,
        instructions: lab.instructions,
        dueAt: lab.due_at,
        maxMarks: lab.max_marks,
        createdAt: lab.created_at,
        attachments: attachmentsByLab.get(lab.id) ?? [],
        progress: toProgressSummary(progressByLab.get(lab.id)),
        submission: toSubmissionSummary(submissionByLab.get(lab.id)),
      };
    });
}

export function assembleConsolidatedSubmissions(
  assignments: StudentAssignmentItem[],
  labs: StudentLabExperimentItem[],
): ConsolidatedSubmissionItem[] {
  const items: ConsolidatedSubmissionItem[] = [];

  for (const assignment of assignments) {
    items.push({
      id: assignment.submission?.id ?? `assignment-${assignment.id}`,
      targetType: "assignment",
      targetId: assignment.id,
      title: assignment.title,
      experimentNumber: null,
      subjectId: assignment.subjectId,
      subjectCode: assignment.subjectCode,
      subjectName: assignment.subjectName,
      dueAt: assignment.dueAt,
      maxMarks: assignment.maxMarks,
      submissionStatus: assignment.submission?.status ?? "pending",
      marks: assignment.submission?.marks ?? null,
      facultyRemarks: assignment.submission?.facultyRemarks ?? null,
      verifiedAt: assignment.submission?.verifiedAt ?? null,
      updatedAt: assignment.submission?.updatedAt ?? assignment.createdAt,
      progressStatus: assignment.progress.status,
    });
  }

  for (const lab of labs) {
    items.push({
      id: lab.submission?.id ?? `lab-${lab.id}`,
      targetType: "lab_experiment",
      targetId: lab.id,
      title: lab.title,
      experimentNumber: lab.experimentNumber,
      subjectId: lab.subjectId,
      subjectCode: lab.subjectCode,
      subjectName: lab.subjectName,
      dueAt: lab.dueAt,
      maxMarks: lab.maxMarks,
      submissionStatus: lab.submission?.status ?? "pending",
      marks: lab.submission?.marks ?? null,
      facultyRemarks: lab.submission?.facultyRemarks ?? null,
      verifiedAt: lab.submission?.verifiedAt ?? null,
      updatedAt: lab.submission?.updatedAt ?? lab.createdAt,
      progressStatus: lab.progress.status,
    });
  }

  // Sort verified/reviewed items with recent updates first, then by due date
  return items.sort((a, b) => {
    const aHasReview = a.verifiedAt !== null || a.submissionStatus !== "pending";
    const bHasReview = b.verifiedAt !== null || b.submissionStatus !== "pending";
    if (aHasReview !== bHasReview) return aHasReview ? -1 : 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export function computeCompletionSummary(
  assignments: StudentAssignmentItem[],
  labs: StudentLabExperimentItem[],
): CompletionSummary {
  const all = [...assignments, ...labs];
  let completedCount = 0;
  let inProgressCount = 0;
  let notStartedCount = 0;
  let verifiedSubmissionsCount = 0;
  let needsAttentionCount = 0;

  let assignmentsCompleted = 0;
  let labsCompleted = 0;

  for (const item of assignments) {
    if (item.progress.status === "completed") assignmentsCompleted += 1;
  }

  for (const item of labs) {
    if (item.progress.status === "completed") labsCompleted += 1;
  }

  for (const item of all) {
    if (item.progress.status === "completed") {
      completedCount += 1;
    } else if (item.progress.status === "in_progress") {
      inProgressCount += 1;
    } else {
      notStartedCount += 1;
    }

    if (item.submission?.status === "verified") {
      verifiedSubmissionsCount += 1;
    } else if (
      item.submission?.status === "needs_revision" ||
      item.submission?.status === "rejected"
    ) {
      needsAttentionCount += 1;
    }
  }

  const totalTasks = all.length;
  const completionPercent =
    totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

  return {
    totalTasks,
    completedCount,
    inProgressCount,
    notStartedCount,
    completionPercent,
    assignmentsTotal: assignments.length,
    assignmentsCompleted,
    labsTotal: labs.length,
    labsCompleted,
    verifiedSubmissionsCount,
    needsAttentionCount,
  };
}

export function getUpcomingDeadlines(
  assignments: StudentAssignmentItem[],
  labs: StudentLabExperimentItem[],
  limit = 6,
  now: Date = new Date(),
): UpcomingDeadlineItem[] {
  const items: UpcomingDeadlineItem[] = [];

  for (const assignment of assignments) {
    if (!assignment.dueAt) continue;
    // Skip tasks that are already faculty-verified
    if (assignment.submission?.status === "verified") continue;
    items.push({
      id: assignment.id,
      targetType: "assignment",
      title: assignment.title,
      subtitle: `${assignment.subjectCode} • Assignment`,
      subjectCode: assignment.subjectCode,
      subjectName: assignment.subjectName,
      dueAt: assignment.dueAt,
      deadline: categorizeDeadline(assignment.dueAt, now),
      progressStatus: assignment.progress.status,
      submissionStatus: assignment.submission?.status ?? null,
      href: `/student/assignments?subject=${encodeURIComponent(assignment.subjectId)}`,
    });
  }

  for (const lab of labs) {
    if (!lab.dueAt) continue;
    if (lab.submission?.status === "verified") continue;
    items.push({
      id: lab.id,
      targetType: "lab_experiment",
      title: `Exp ${lab.experimentNumber}: ${lab.title}`,
      subtitle: `${lab.subjectCode} • Lab Experiment`,
      subjectCode: lab.subjectCode,
      subjectName: lab.subjectName,
      dueAt: lab.dueAt,
      deadline: categorizeDeadline(lab.dueAt, now),
      progressStatus: lab.progress.status,
      submissionStatus: lab.submission?.status ?? null,
      href: `/student/labs?subject=${encodeURIComponent(lab.subjectId)}`,
    });
  }

  return items
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
    .slice(0, limit);
}

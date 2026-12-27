import { describe, expect, it } from "vitest";
import {
  assembleConsolidatedSubmissions,
  assembleStudentAssignments,
  assembleStudentLabExperiments,
  categorizeDeadline,
  computeCompletionSummary,
  formatFileSize,
  getUpcomingDeadlines,
  toSafeAttachment,
  validateTaskProgressInput,
  type AssignmentRow,
  type AttachmentRow,
  type LabExperimentRow,
  type ProgressRow,
  type SubjectRow,
  type SubmissionRow,
} from "@/lib/queries/student-helpers";

const SUBJECT_DBMS: SubjectRow = {
  id: "30000000-0000-4000-8000-000000000002",
  semester_id: "10000000-0000-4000-8000-000000000004",
  code: "4CS4-05",
  name: "Database Management System",
  subject_type: "both",
  credits: 4,
  is_active: true,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const SUBJECT_DBMS_LAB: SubjectRow = {
  id: "30000000-0000-4000-8000-000000000005",
  semester_id: "10000000-0000-4000-8000-000000000004",
  code: "4CS4-21",
  name: "Database Management System Lab",
  subject_type: "lab",
  credits: 1.5,
  is_active: true,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

describe("categorizeDeadline", () => {
  const now = new Date("2026-03-10T10:00:00Z");

  it("categorizes missing deadlines as no_deadline", () => {
    const meta = categorizeDeadline(null, now);
    expect(meta.category).toBe("no_deadline");
    expect(meta.formattedDate).toBeNull();
  });

  it("categorizes past dates as overdue", () => {
    const meta = categorizeDeadline("2026-03-08T10:00:00Z", now);
    expect(meta.category).toBe("overdue");
    expect(meta.label).toBe("Overdue");
    expect(meta.relativeText).toContain("overdue");
  });

  it("categorizes deadlines within 72 hours as due_soon", () => {
    const meta = categorizeDeadline("2026-03-11T10:00:00Z", now);
    expect(meta.category).toBe("due_soon");
    expect(meta.label).toBe("Due soon");
  });

  it("categorizes deadlines further than 72 hours as upcoming", () => {
    const meta = categorizeDeadline("2026-03-20T10:00:00Z", now);
    expect(meta.category).toBe("upcoming");
    expect(meta.label).toBe("Upcoming");
  });
});

describe("toSafeAttachment & formatFileSize", () => {
  it("strips private storage_path and storage_bucket from client attachment metadata", () => {
    const row: AttachmentRow = {
      id: "70000000-0000-4000-8000-000000000001",
      storage_bucket: "academic-materials",
      storage_path: "sections/sec-1/subjects/sub-1/assignments/a-1/sheet.pdf",
      file_name: "sheet.pdf",
      mime_type: "application/pdf",
      size_bytes: 245760,
      uploaded_by: "40000000-0000-4000-8000-000000000011",
      assignment_id: "50000000-0000-4000-8000-000000000001",
      lab_experiment_id: null,
      section_id: "20000000-0000-4000-8000-000000000001",
      subject_id: SUBJECT_DBMS.id,
      created_at: "2026-03-01T00:00:00Z",
    };

    const safe = toSafeAttachment(row);
    expect(safe).toEqual({
      id: row.id,
      fileName: "sheet.pdf",
      mimeType: "application/pdf",
      sizeBytes: 245760,
      createdAt: "2026-03-01T00:00:00Z",
      isImage: false,
      isPdf: true,
    });
    expect("storage_path" in safe).toBe(false);
    expect("storage_bucket" in safe).toBe(false);
  });

  it("formats byte sizes cleanly", () => {
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(2048)).toBe("2.0 KB");
    expect(formatFileSize(2 * 1024 * 1024)).toBe("2.0 MB");
  });
});

describe("validateTaskProgressInput", () => {
  const validUuid = "50000000-0000-4000-8000-000000000001";

  it("accepts valid assignment progress input and trims notes", () => {
    const result = validateTaskProgressInput({
      targetType: "assignment",
      targetId: validUuid,
      status: "completed",
      personalNotes: "  Finished ER diagram  ",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.personalNotes).toBe("Finished ER diagram");
    }
  });

  it("rejects invalid status or non-UUID targetId", () => {
    expect(
      validateTaskProgressInput({
        targetType: "assignment",
        targetId: "not-a-uuid",
        status: "completed",
      }).ok,
    ).toBe(false);

    expect(
      validateTaskProgressInput({
        targetType: "assignment",
        targetId: validUuid,
        status: "verified",
      }).ok,
    ).toBe(false);
  });

  it("rejects notes exceeding 1000 characters", () => {
    const result = validateTaskProgressInput({
      targetType: "lab_experiment",
      targetId: validUuid,
      status: "in_progress",
      personalNotes: "x".repeat(1001),
    });

    expect(result.ok).toBe(false);
  });
});

describe("data assembly & completion summaries", () => {
  const assignmentRow: AssignmentRow = {
    id: "50000000-0000-4000-8000-000000000001",
    subject_id: SUBJECT_DBMS.id,
    section_id: "20000000-0000-4000-8000-000000000001",
    created_by: "40000000-0000-4000-8000-000000000011",
    title: "ER Modeling & Normalization",
    description: "Normalize to BCNF",
    instructions: "Submit handwritten A4 sheets",
    due_at: "2026-03-15T12:00:00Z",
    max_marks: 20,
    is_published: true,
    created_at: "2026-03-01T00:00:00Z",
    updated_at: "2026-03-01T00:00:00Z",
  };

  const labRow: LabExperimentRow = {
    id: "60000000-0000-4000-8000-000000000001",
    subject_id: SUBJECT_DBMS_LAB.id,
    section_id: "20000000-0000-4000-8000-000000000001",
    created_by: "40000000-0000-4000-8000-000000000011",
    experiment_number: 1,
    title: "SQL DDL & Joins",
    aim: "Create tables with constraints",
    instructions: "Bring lab manual",
    due_at: "2026-03-12T12:00:00Z",
    max_marks: 10,
    is_published: true,
    created_at: "2026-03-01T00:00:00Z",
    updated_at: "2026-03-01T00:00:00Z",
  };

  const progressRow: ProgressRow = {
    id: "80000000-0000-4000-8000-000000000001",
    student_id: "40000000-0000-4000-8000-000000000101",
    assignment_id: assignmentRow.id,
    lab_experiment_id: null,
    status: "completed",
    personal_notes: "Done",
    completed_at: "2026-03-05T10:00:00Z",
    created_at: "2026-03-05T10:00:00Z",
    updated_at: "2026-03-05T10:00:00Z",
  };

  const submissionRow: SubmissionRow = {
    id: "90000000-0000-4000-8000-000000000001",
    student_id: "40000000-0000-4000-8000-000000000101",
    assignment_id: null,
    lab_experiment_id: labRow.id,
    status: "verified",
    marks: 9.5,
    faculty_remarks: "Clean SQL schema",
    verified_by: "40000000-0000-4000-8000-000000000011",
    verified_at: "2026-03-06T10:00:00Z",
    created_at: "2026-03-06T10:00:00Z",
    updated_at: "2026-03-06T10:00:00Z",
  };

  it("joins subjects, progress, and read-only submissions and computes summary", () => {
    const assignments = assembleStudentAssignments({
      assignments: [assignmentRow],
      subjects: [SUBJECT_DBMS, SUBJECT_DBMS_LAB],
      attachments: [],
      progressRows: [progressRow],
      submissions: [submissionRow],
    });

    const labs = assembleStudentLabExperiments({
      labs: [labRow],
      subjects: [SUBJECT_DBMS, SUBJECT_DBMS_LAB],
      attachments: [],
      progressRows: [progressRow],
      submissions: [submissionRow],
    });

    expect(assignments[0]?.subjectCode).toBe("4CS4-05");
    expect(assignments[0]?.progress.status).toBe("completed");
    expect(labs[0]?.submission?.status).toBe("verified");
    expect(labs[0]?.submission?.marks).toBe(9.5);

    const summary = computeCompletionSummary(assignments, labs);
    expect(summary).toEqual({
      totalTasks: 2,
      completedCount: 1,
      inProgressCount: 0,
      notStartedCount: 1,
      completionPercent: 50,
      assignmentsTotal: 1,
      assignmentsCompleted: 1,
      labsTotal: 1,
      labsCompleted: 0,
      verifiedSubmissionsCount: 1,
      needsAttentionCount: 0,
    });

    // Verified lab should be excluded from upcoming deadlines
    const deadlines = getUpcomingDeadlines(
      assignments,
      labs,
      5,
      new Date("2026-03-10T10:00:00Z"),
    );
    expect(deadlines).toHaveLength(1);
    expect(deadlines[0]?.id).toBe(assignmentRow.id);

    const consolidated = assembleConsolidatedSubmissions(assignments, labs);
    expect(consolidated).toHaveLength(2);
    // Verified item comes first
    expect(consolidated[0]?.submissionStatus).toBe("verified");
  });
});

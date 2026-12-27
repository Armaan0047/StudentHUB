import { describe, expect, it } from "vitest";
import {
  assembleSectionRoster,
  assembleTeacherAssignments,
  buildPrivateAttachmentStoragePath,
  computeSubmissionCounts,
  computeTeacherAnalytics,
  computeTeacherOverviewStats,
  groupTeacherMappingsBySubject,
  MAX_ATTACHMENT_SIZE_BYTES,
  sanitizeAttachmentFileName,
  validateAttachmentFileMeta,
  validateBulkVerifySubmissionsInput,
  validateCreateAssignmentInput,
  validateCreateLabExperimentInput,
  validateMarksValue,
  validateVerifyStudentSubmissionInput,
} from "@/lib/queries/teacher-helpers";

const SUBJ_ID = "10000000-0000-4000-8000-000000000001";
const SEC_A_ID = "20000000-0000-4000-8000-000000000001";
const SEC_B_ID = "20000000-0000-4000-8000-000000000002";
const ASSIGN_ID = "50000000-0000-4000-8000-000000000001";
const STU_1 = "40000000-0000-4000-8000-000000000101";
const STU_2 = "40000000-0000-4000-8000-000000000102";

describe("teacher-helpers: attachment validation & private storage paths", () => {
  it("sanitizes unsafe filenames and strips path traversal segments", () => {
    expect(
      sanitizeAttachmentFileName("../../etc/passwd /DBMS Unit 2 (Final)?.pdf"),
    ).toBe("DBMS-Unit-2-Final.pdf");
    expect(sanitizeAttachmentFileName("   ", "application/pdf")).toBe(
      "attachment.pdf",
    );
  });

  it("validates MIME allowlist and 10 MB size ceiling", () => {
    const valid = validateAttachmentFileMeta({
      fileName: "DBMS_Lab_Manual.pdf",
      mimeType: "application/pdf",
      sizeBytes: 2_048_000,
    });
    expect(valid.ok).toBe(true);

    const badMime = validateAttachmentFileMeta({
      fileName: "script.exe",
      mimeType: "application/x-msdownload",
      sizeBytes: 1024,
    });
    expect(badMime.ok).toBe(false);

    const oversized = validateAttachmentFileMeta({
      fileName: "huge.pdf",
      mimeType: "application/pdf",
      sizeBytes: MAX_ATTACHMENT_SIZE_BYTES + 1,
    });
    expect(oversized.ok).toBe(false);

    const empty = validateAttachmentFileMeta({
      fileName: "empty.png",
      mimeType: "image/png",
      sizeBytes: 0,
    });
    expect(empty.ok).toBe(false);
  });

  it("builds RLS-compliant private storage paths under sections/<section>/subjects/<subject>", () => {
    const path = buildPrivateAttachmentStoragePath({
      sectionId: SEC_A_ID,
      subjectId: SUBJ_ID,
      targetType: "assignment",
      targetId: ASSIGN_ID,
      fileName: "Unit 1 Sheet.pdf",
      mimeType: "application/pdf",
      uniqueId: "abc-123",
    });

    expect(path).toBe(
      `sections/${SEC_A_ID}/subjects/${SUBJ_ID}/assignments/${ASSIGN_ID}/abc-123-Unit-1-Sheet.pdf`,
    );

    const labPath = buildPrivateAttachmentStoragePath({
      sectionId: SEC_B_ID,
      subjectId: SUBJ_ID,
      targetType: "lab_experiment",
      targetId: ASSIGN_ID,
      fileName: "Circuit Photo.webp",
      mimeType: "image/webp",
      uniqueId: "def-456",
    });
    expect(labPath).toContain(
      `sections/${SEC_B_ID}/subjects/${SUBJ_ID}/labs/${ASSIGN_ID}/def-456-Circuit-Photo.webp`,
    );
  });
});

describe("teacher-helpers: assignment, lab, marks & verification validation", () => {
  it("validates multi-section assignment creation and deduplicates sectionIds", () => {
    const res = validateCreateAssignmentInput({
      subjectId: SUBJ_ID,
      sectionIds: [SEC_A_ID, SEC_B_ID, SEC_A_ID],
      title: "  ER Modeling & Normalization  ",
      maxMarks: 10,
      isPublished: true,
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.sectionIds).toEqual([SEC_A_ID, SEC_B_ID]);
      expect(res.value.title).toBe("ER Modeling & Normalization");
      expect(res.value.maxMarks).toBe(10);
    }

    const emptySections = validateCreateAssignmentInput({
      subjectId: SUBJ_ID,
      sectionIds: [],
      title: "Valid Title",
    });
    expect(emptySections.ok).toBe(false);
  });

  it("validates lab experiment creation including positive integer experimentNumber", () => {
    const ok = validateCreateLabExperimentInput({
      subjectId: SUBJ_ID,
      sectionIds: [SEC_A_ID],
      experimentNumber: 3,
      title: "SQL Joins & Views",
      aim: "Practice inner and outer joins",
      maxMarks: 15,
    });
    expect(ok.ok).toBe(true);

    const zeroExp = validateCreateLabExperimentInput({
      subjectId: SUBJ_ID,
      sectionIds: [SEC_A_ID],
      experimentNumber: 0,
      title: "Invalid Exp",
    });
    expect(zeroExp.ok).toBe(false);
  });

  it("enforces 0 <= marks <= max_marks", () => {
    expect(validateMarksValue(8.5, 10)).toEqual({ ok: true, value: 8.5 });
    expect(validateMarksValue(null, 10)).toEqual({ ok: true, value: null });
    expect(validateMarksValue(-1, 10).ok).toBe(false);
    expect(validateMarksValue(12, 10).ok).toBe(false);
  });

  it("validates individual and bulk submission verification payloads", () => {
    const single = validateVerifyStudentSubmissionInput(
      {
        targetType: "assignment",
        targetId: ASSIGN_ID,
        studentId: STU_1,
        status: "verified",
        marks: 9,
        facultyRemarks: "  Well structured diagrams  ",
      },
      10,
    );
    expect(single.ok).toBe(true);
    if (single.ok) {
      expect(single.value.facultyRemarks).toBe("Well structured diagrams");
    }

    const overMax = validateVerifyStudentSubmissionInput(
      {
        targetType: "assignment",
        targetId: ASSIGN_ID,
        studentId: STU_1,
        status: "verified",
        marks: 15,
      },
      10,
    );
    expect(overMax.ok).toBe(false);

    const bulk = validateBulkVerifySubmissionsInput(
      {
        targetType: "lab_experiment",
        targetId: ASSIGN_ID,
        studentIds: [STU_1, STU_2, STU_1],
        status: "verified",
        marks: 10,
      },
      10,
    );
    expect(bulk.ok).toBe(true);
    if (bulk.ok) {
      expect(bulk.value.studentIds).toEqual([STU_1, STU_2]);
      expect(bulk.value.facultyRemarks).toBeUndefined();
    }
  });
});

describe("teacher-helpers: data assembly & stats", () => {
  it("groups mappings, computes submission counts, strips storage_path, and sorts roster by roll number", () => {
    const groups = groupTeacherMappingsBySubject([
      {
        id: "m1",
        subjectId: SUBJ_ID,
        sectionId: SEC_B_ID,
        subject: {
          id: SUBJ_ID,
          code: "4CS4-05",
          name: "DBMS",
          subjectType: "both",
          credits: 4,
        },
        section: {
          id: SEC_B_ID,
          code: "B",
          branch: "CS",
          displayName: "Section B — CS",
          semesterId: "sem-4",
        },
        semester: null,
      },
      {
        id: "m2",
        subjectId: SUBJ_ID,
        sectionId: SEC_A_ID,
        subject: {
          id: SUBJ_ID,
          code: "4CS4-05",
          name: "DBMS",
          subjectType: "both",
          credits: 4,
        },
        section: {
          id: SEC_A_ID,
          code: "A",
          branch: "CS",
          displayName: "Section A — CS",
          semesterId: "sem-4",
        },
        semester: null,
      },
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0]?.sections.map((s) => s.code)).toEqual(["A", "B"]);

    const counts = computeSubmissionCounts(
      [STU_1, STU_2],
      [
        {
          id: "sub-1",
          student_id: STU_1,
          assignment_id: ASSIGN_ID,
          lab_experiment_id: null,
          status: "verified",
          marks: 9,
          faculty_remarks: "Good",
          verified_by: "teacher-1",
          verified_at: "2026-03-12T10:00:00Z",
          created_at: "2026-03-12T10:00:00Z",
          updated_at: "2026-03-12T10:00:00Z",
        },
      ],
    );
    expect(counts.verifiedCount).toBe(1);
    expect(counts.pendingCount).toBe(1);
    expect(counts.unverifiedCount).toBe(1);

    const assembled = assembleTeacherAssignments({
      assignments: [
        {
          id: ASSIGN_ID,
          subject_id: SUBJ_ID,
          section_id: SEC_A_ID,
          created_by: "teacher-1",
          title: "Unit 1",
          description: null,
          instructions: null,
          due_at: null,
          max_marks: 10,
          is_published: true,
          created_at: "2026-03-01T00:00:00Z",
          updated_at: "2026-03-01T00:00:00Z",
        },
      ],
      subjects: [
        {
          id: SUBJ_ID,
          semester_id: "sem-4",
          code: "4CS4-05",
          name: "DBMS",
          subject_type: "both",
          credits: 4,
          is_active: true,
          created_at: "",
          updated_at: "",
        },
      ],
      sections: [
        {
          id: SEC_A_ID,
          semester_id: "sem-4",
          code: "A",
          branch: "CS",
          display_name: "Section A — CS",
          is_active: true,
          created_at: "",
          updated_at: "",
        },
      ],
      attachments: [
        {
          id: "att-1",
          storage_bucket: "academic-materials",
          storage_path: "sections/secret/path.pdf",
          file_name: "sheet.pdf",
          mime_type: "application/pdf",
          size_bytes: 5000,
          uploaded_by: "teacher-1",
          assignment_id: ASSIGN_ID,
          lab_experiment_id: null,
          section_id: SEC_A_ID,
          subject_id: SUBJ_ID,
          created_at: "2026-03-01T00:00:00Z",
        },
      ],
      submissions: [],
      studentsBySection: new Map([[SEC_A_ID, [STU_1, STU_2]]]),
    });

    expect(assembled[0]?.attachments).toHaveLength(1);
    expect(
      "storage_path" in (assembled[0]?.attachments[0] as unknown as Record<string, unknown>),
    ).toBe(false);

    const stats = computeTeacherOverviewStats({
      mappings: [],
      assignments: assembled,
      labs: [],
      totalStudentsAcrossSections: 2,
    });
    expect(stats.publishedAssignments).toBe(1);
    expect(stats.pendingVerificationCount).toBe(2);

    const roster = assembleSectionRoster({
      students: [
        {
          id: STU_2,
          full_name: "Zoya Khan",
          email: "student.a02@poornima.org",
          roll_number: "PIET24CS002",
          section_id: SEC_A_ID,
        },
        {
          id: STU_1,
          full_name: "Aarav Sharma",
          email: "student.a01@poornima.org",
          roll_number: "PIET24CS001",
          section_id: SEC_A_ID,
        },
      ],
      submissions: [],
    });
    expect(roster.map((r) => r.rollNumber)).toEqual([
      "PIET24CS001",
      "PIET24CS002",
    ]);
  });

  it("computes teacher completion & verification analytics across sections and deadlines", () => {
    const now = new Date("2026-04-10T12:00:00Z");
    const analytics = computeTeacherAnalytics({
      now,
      assignments: [
        {
          id: ASSIGN_ID,
          subjectId: SUBJ_ID,
          subjectCode: "4CS4-05",
          subjectName: "DBMS",
          sectionId: SEC_A_ID,
          sectionCode: "A",
          sectionName: "Section A — CS",
          createdBy: "t1",
          title: "Unit 1",
          description: null,
          instructions: null,
          dueAt: "2026-04-08T12:00:00Z", // overdue
          maxMarks: 10,
          isPublished: true,
          createdAt: "2026-04-01T00:00:00Z",
          updatedAt: "2026-04-01T00:00:00Z",
          attachments: [],
          counts: {
            totalStudents: 4,
            pendingCount: 1,
            submittedCount: 0,
            verifiedCount: 3,
            needsRevisionCount: 0,
            rejectedCount: 0,
            unverifiedCount: 1,
          },
        },
      ],
      labs: [
        {
          id: "lab-1",
          subjectId: SUBJ_ID,
          subjectCode: "4CS4-05",
          subjectName: "DBMS",
          sectionId: SEC_B_ID,
          sectionCode: "B",
          sectionName: "Section B — CS",
          createdBy: "t1",
          experimentNumber: 1,
          title: "SQL Lab",
          aim: null,
          instructions: null,
          dueAt: "2026-04-11T12:00:00Z", // due_soon
          maxMarks: 10,
          isPublished: true,
          createdAt: "2026-04-01T00:00:00Z",
          updatedAt: "2026-04-01T00:00:00Z",
          attachments: [],
          counts: {
            totalStudents: 4,
            pendingCount: 2,
            submittedCount: 0,
            verifiedCount: 2,
            needsRevisionCount: 0,
            rejectedCount: 0,
            unverifiedCount: 2,
          },
        },
      ],
    });

    expect(analytics.totalPublishedItems).toBe(2);
    expect(analytics.totalExpectedSubmissions).toBe(8);
    expect(analytics.totalVerifiedSubmissions).toBe(5);
    expect(analytics.totalPendingSubmissions).toBe(3);
    expect(analytics.overallVerificationRate).toBe(63);
    expect(analytics.overdueCount).toBe(1);
    expect(analytics.dueSoonCount).toBe(1);
    expect(analytics.sectionBreakdown).toHaveLength(2);
    expect(analytics.sectionBreakdown[0]?.verificationRate).toBe(75);
    expect(analytics.sectionBreakdown[1]?.verificationRate).toBe(50);
  });
});

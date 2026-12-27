import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockVerifyStudentSubmission = vi.fn();
const mockBulkVerifySubmissions = vi.fn();
const mockCreateAssignment = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
  }),
}));

vi.mock("@/app/teacher/actions", () => ({
  verifyStudentSubmission: (...args: unknown[]) =>
    mockVerifyStudentSubmission(...args),
  bulkVerifySubmissions: (...args: unknown[]) =>
    mockBulkVerifySubmissions(...args),
  createAssignment: (...args: unknown[]) => mockCreateAssignment(...args),
  updateAssignment: vi.fn(),
  toggleAssignmentPublish: vi.fn(),
  deleteAssignment: vi.fn(),
}));

import { AssignmentsManager } from "@/components/teacher/assignments-manager";
import { AttachmentManager } from "@/components/teacher/attachment-manager";
import { SubmissionsVerifier } from "@/components/teacher/submissions-verifier";
import type {
  RosterStudentRow,
  SafeAttachment,
  TeacherAssignmentItem,
  TeacherSubjectGroup,
} from "@/lib/queries/teacher-helpers";

const SUBJ_ID = "10000000-0000-4000-8000-000000000001";
const SEC_A_ID = "20000000-0000-4000-8000-000000000001";
const SEC_B_ID = "20000000-0000-4000-8000-000000000002";
const ASSIGN_ID = "50000000-0000-4000-8000-000000000001";
const STU_1 = "40000000-0000-4000-8000-000000000101";
const STU_2 = "40000000-0000-4000-8000-000000000102";

const subjectGroups: TeacherSubjectGroup[] = [
  {
    subject: {
      id: SUBJ_ID,
      code: "4CS4-05",
      name: "Database Management Systems",
      subjectType: "both",
      credits: 4,
    },
    semester: {
      id: "sem-4",
      academicYear: "2025-26",
      yearOfStudy: 2,
      semesterNumber: 4,
      name: "B.Tech 2nd Year — Semester 4",
      isActive: true,
    },
    sections: [
      {
        id: SEC_A_ID,
        code: "A",
        branch: "CS",
        displayName: "Section A — CS",
        semesterId: "sem-4",
      },
      {
        id: SEC_B_ID,
        code: "B",
        branch: "CS",
        displayName: "Section B — CS",
        semesterId: "sem-4",
      },
    ],
  },
];

const sampleAssignments: TeacherAssignmentItem[] = [
  {
    id: ASSIGN_ID,
    subjectId: SUBJ_ID,
    subjectCode: "4CS4-05",
    subjectName: "Database Management Systems",
    sectionId: SEC_A_ID,
    sectionCode: "A",
    sectionName: "Section A — CS",
    createdBy: "teacher-1",
    title: "ER Diagram & Normalization",
    description: "Design normalized schema",
    instructions: "Submit in lab notebook",
    dueAt: null,
    maxMarks: 10,
    isPublished: true,
    createdAt: "2026-03-01T00:00:00Z",
    updatedAt: "2026-03-01T00:00:00Z",
    attachments: [],
    counts: {
      totalStudents: 2,
      pendingCount: 2,
      submittedCount: 0,
      verifiedCount: 0,
      needsRevisionCount: 0,
      rejectedCount: 0,
      unverifiedCount: 2,
    },
  },
];

const sampleRoster: RosterStudentRow[] = [
  {
    studentId: STU_1,
    fullName: "Aarav Sharma",
    email: "student.a01@poornima.org",
    rollNumber: "PIET24CS001",
    sectionId: SEC_A_ID,
    submission: {
      id: null,
      status: "pending",
      marks: null,
      facultyRemarks: null,
      verifiedBy: null,
      verifiedAt: null,
      updatedAt: null,
    },
    progressStatus: null,
  },
  {
    studentId: STU_2,
    fullName: "Diya Verma",
    email: "student.a02@poornima.org",
    rollNumber: "PIET24CS002",
    sectionId: SEC_A_ID,
    submission: {
      id: null,
      status: "submitted",
      marks: null,
      facultyRemarks: null,
      verifiedBy: null,
      verifiedAt: null,
      updatedAt: null,
    },
    progressStatus: null,
  },
];

describe("SubmissionsVerifier component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("supports selecting multiple students and applying bulk verification", async () => {
    const user = userEvent.setup();
    mockBulkVerifySubmissions.mockResolvedValue({
      ok: true,
      data: {
        updatedCount: 2,
        results: [
          {
            studentId: STU_1,
            submission: {
              id: "sub-1",
              status: "verified",
              marks: 9,
              facultyRemarks: "Verified together",
              verifiedBy: "teacher-1",
              verifiedAt: "2026-03-14T10:00:00Z",
              updatedAt: "2026-03-14T10:00:00Z",
            },
          },
          {
            studentId: STU_2,
            submission: {
              id: "sub-2",
              status: "verified",
              marks: 9,
              facultyRemarks: "Verified together",
              verifiedBy: "teacher-1",
              verifiedAt: "2026-03-14T10:00:00Z",
              updatedAt: "2026-03-14T10:00:00Z",
            },
          },
        ],
      },
    });

    render(
      <SubmissionsVerifier
        subjectGroups={subjectGroups}
        assignments={sampleAssignments}
        labs={[]}
        selectedTarget={{
          id: ASSIGN_ID,
          targetType: "assignment",
          title: "ER Diagram & Normalization",
          experimentNumber: null,
          subjectId: SUBJ_ID,
          subjectCode: "4CS4-05",
          subjectName: "Database Management Systems",
          sectionId: SEC_A_ID,
          sectionCode: "A",
          sectionName: "Section A — CS",
          dueAt: null,
          maxMarks: 10,
          isPublished: true,
        }}
        initialRoster={sampleRoster}
        rosterError={null}
      />,
    );

    await user.click(screen.getByRole("button", { name: /Select All \(2\)/i }));
    await user.type(screen.getByLabelText("Bulk uniform marks"), "9");
    await user.type(
      screen.getByLabelText("Bulk faculty remark"),
      "Verified together",
    );
    await user.click(
      screen.getByRole("button", { name: /Apply to 2 Selected/i }),
    );

    await waitFor(() => {
      expect(mockBulkVerifySubmissions).toHaveBeenCalledWith({
        targetType: "assignment",
        targetId: ASSIGN_ID,
        studentIds: [STU_1, STU_2],
        status: "verified",
        marks: 9,
        facultyRemarks: "Verified together",
      });
    });

    expect(
      await screen.findByText(/Updated 2 student submissions/i),
    ).toBeInTheDocument();
  });

  it("exports verified marks CSV via /api/teacher/submissions/export when clicking Export CSV", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Roll Number,Student Name\r\nPIET24CS001,Aarav\r\n", {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition":
            'attachment; filename="studenthub-4cs4-05-sec-a-assignment-er.csv"',
          "Cache-Control": "no-store, private",
        },
      }),
    );

    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const createObjectUrlMock = vi.fn().mockReturnValue("blob:mock-csv");
    const revokeObjectUrlMock = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: createObjectUrlMock,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: revokeObjectUrlMock,
    });

    try {
      render(
        <SubmissionsVerifier
          subjectGroups={subjectGroups}
          assignments={sampleAssignments}
          labs={[]}
          selectedTarget={{
            id: ASSIGN_ID,
            targetType: "assignment",
            title: "ER Diagram & Normalization",
            experimentNumber: null,
            subjectId: SUBJ_ID,
            subjectCode: "4CS4-05",
            subjectName: "Database Management Systems",
            sectionId: SEC_A_ID,
            sectionCode: "A",
            sectionName: "Section A — CS",
            dueAt: null,
            maxMarks: 10,
            isPublished: true,
          }}
          initialRoster={sampleRoster}
          rosterError={null}
        />,
      );

      await user.click(
        screen.getByRole("button", { name: "Export verified marks as CSV" }),
      );

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith(
          `/api/teacher/submissions/export?targetType=assignment&targetId=${encodeURIComponent(ASSIGN_ID)}`,
          expect.objectContaining({
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
          }),
        );
      });

      expect(
        await screen.findByText(/Downloaded verified marks sheet/i),
      ).toBeInTheDocument();
      expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
      expect(revokeObjectUrlMock).toHaveBeenCalledWith("blob:mock-csv");
    } finally {
      fetchSpy.mockRestore();
      Object.defineProperty(URL, "createObjectURL", {
        configurable: true,
        writable: true,
        value: originalCreateObjectURL,
      });
      Object.defineProperty(URL, "revokeObjectURL", {
        configurable: true,
        writable: true,
        value: originalRevokeObjectURL,
      });
    }
  });

  it("validates marks inline and rejects marks above max_marks before calling server action", async () => {
    const user = userEvent.setup();

    render(
      <SubmissionsVerifier
        subjectGroups={subjectGroups}
        assignments={sampleAssignments}
        labs={[]}
        selectedTarget={{
          id: ASSIGN_ID,
          targetType: "assignment",
          title: "ER Diagram & Normalization",
          experimentNumber: null,
          subjectId: SUBJ_ID,
          subjectCode: "4CS4-05",
          subjectName: "Database Management Systems",
          sectionId: SEC_A_ID,
          sectionCode: "A",
          sectionName: "Section A — CS",
          dueAt: null,
          maxMarks: 10,
          isPublished: true,
        }}
        initialRoster={sampleRoster}
        rosterError={null}
      />,
    );

    await user.type(screen.getByLabelText("Marks for Aarav Sharma"), "15");
    await user.click(
      screen.getByRole("button", {
        name: "Save verification for Aarav Sharma",
      }),
    );

    expect(
      await screen.findByText(/cannot exceed maximum marks \(10\)/i),
    ).toBeInTheDocument();
    expect(mockVerifyStudentSubmission).not.toHaveBeenCalled();
  });

  it("renders roster error state cleanly", () => {
    render(
      <SubmissionsVerifier
        subjectGroups={subjectGroups}
        assignments={sampleAssignments}
        labs={[]}
        selectedTarget={null}
        initialRoster={[]}
        rosterError="Assignment not found or you are not assigned to this section."
      />,
    );

    expect(
      screen.getByText("Unable to load verification roster"),
    ).toBeInTheDocument();
  });
});

describe("AttachmentManager component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders attachments, opens preview viewer, and deletes via API", async () => {
    const user = userEvent.setup();
    const initial: SafeAttachment[] = [
      {
        id: "70000000-0000-4000-8000-000000000001",
        fileName: "DBMS_Sheet.pdf",
        mimeType: "application/pdf",
        sizeBytes: 4096,
        createdAt: "2026-03-10T10:00:00Z",
        isImage: false,
        isPdf: true,
      },
    ];

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ deletedId: "70000000-0000-4000-8000-000000000001" }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <AttachmentManager
        targetType="assignment"
        targetId={ASSIGN_ID}
        initialAttachments={initial}
      />,
    );

    expect(screen.getByText("DBMS_Sheet.pdf")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Delete DBMS_Sheet.pdf" }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/teacher/attachments/70000000-0000-4000-8000-000000000001",
        expect.objectContaining({ method: "DELETE" }),
      );
    });

    expect(
      await screen.findByText(/No private PDFs or reference photos attached/i),
    ).toBeInTheDocument();
    fetchMock.mockRestore();
  });
});

describe("AssignmentsManager component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders empty state when teacher has no assigned subject-section mappings", () => {
    render(
      <AssignmentsManager subjectGroups={[]} initialAssignments={[]} />,
    );
    expect(
      screen.getByText("No subject-section mappings assigned yet"),
    ).toBeInTheDocument();
  });

  it("submits multi-section assignment creation via Server Action", async () => {
    const user = userEvent.setup();
    mockCreateAssignment.mockResolvedValue({
      ok: true,
      data: { createdIds: ["a1", "a2"], count: 2 },
    });

    render(
      <AssignmentsManager
        subjectGroups={subjectGroups}
        initialAssignments={sampleAssignments}
      />,
    );

    await user.click(screen.getByRole("button", { name: /New Assignment/i }));
    await user.type(
      screen.getByPlaceholderText(/Unit 2 — Normalization/i),
      "Unit 4 — Transactions",
    );
    await user.click(
      screen.getByRole("button", { name: /Create for 2 Sections/i }),
    );

    await waitFor(() => {
      expect(mockCreateAssignment).toHaveBeenCalledWith(
        expect.objectContaining({
          subjectId: SUBJ_ID,
          sectionIds: [SEC_A_ID, SEC_B_ID],
          title: "Unit 4 — Transactions",
        }),
      );
    });
  });
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AssignmentsBoard } from "@/components/student/assignments-board";
import { SubmissionsBoard } from "@/components/student/submissions-board";
import { TaskProgressControl } from "@/components/student/task-progress-control";
import type {
  ConsolidatedSubmissionItem,
  StudentAssignmentItem,
  SubjectSummary,
} from "@/lib/queries/student-helpers";

vi.mock("@/app/student/actions", () => ({
  updateStudentTaskProgress: vi.fn(),
}));

const SUBJECTS: SubjectSummary[] = [
  {
    id: "30000000-0000-4000-8000-000000000002",
    code: "4CS4-05",
    name: "Database Management System",
    subjectType: "both",
    credits: 4,
  },
  {
    id: "30000000-0000-4000-8000-000000000003",
    code: "4CS4-06",
    name: "Theory of Computation",
    subjectType: "theory",
    credits: 3,
  },
];

const SAMPLE_ASSIGNMENT: StudentAssignmentItem = {
  id: "50000000-0000-4000-8000-000000000001",
  subjectId: SUBJECTS[0]!.id,
  subjectCode: "4CS4-05",
  subjectName: "Database Management System",
  title: "Assignment 1: ER Modeling",
  description: "Design ER diagram and normalize to BCNF.",
  instructions: "Submit on A4 sheets.",
  dueAt: "2027-03-15T12:00:00Z",
  maxMarks: 20,
  createdAt: "2026-03-01T00:00:00Z",
  attachments: [
    {
      id: "70000000-0000-4000-8000-000000000001",
      fileName: "er-sheet.pdf",
      mimeType: "application/pdf",
      sizeBytes: 120000,
      createdAt: "2026-03-01T00:00:00Z",
      isImage: false,
      isPdf: true,
    },
  ],
  progress: {
    id: null,
    status: "not_started",
    personalNotes: null,
    completedAt: null,
    updatedAt: null,
  },
  submission: {
    id: "90000000-0000-4000-8000-000000000001",
    status: "verified",
    marks: 18,
    facultyRemarks: "Neat ER cardinality notation.",
    verifiedAt: "2026-03-08T09:00:00Z",
    updatedAt: "2026-03-08T09:00:00Z",
  },
};

describe("TaskProgressControl", () => {
  it("updates personal progress status via submitAction and shows saved state", async () => {
    const user = userEvent.setup();
    const submitAction = vi.fn().mockResolvedValue({
      ok: true,
      data: {
        id: "80000000-0000-4000-8000-000000000001",
        status: "completed",
        personalNotes: null,
        completedAt: "2026-03-10T10:00:00Z",
        updatedAt: "2026-03-10T10:00:00Z",
      },
    });

    render(
      <TaskProgressControl
        targetType="assignment"
        targetId={SAMPLE_ASSIGNMENT.id}
        initialProgress={SAMPLE_ASSIGNMENT.progress}
        submitAction={submitAction}
      />,
    );

    await user.click(screen.getByRole("button", { name: /Completed/i }));

    expect(submitAction).toHaveBeenCalledWith({
      targetType: "assignment",
      targetId: SAMPLE_ASSIGNMENT.id,
      status: "completed",
      personalNotes: null,
    });
    expect(await screen.findByText("Saved")).toBeInTheDocument();
  });

  it("reverts status and renders an alert when submitAction fails", async () => {
    const user = userEvent.setup();
    const submitAction = vi.fn().mockResolvedValue({
      ok: false,
      error: "Could not save your progress update.",
    });

    render(
      <TaskProgressControl
        targetType="assignment"
        targetId={SAMPLE_ASSIGNMENT.id}
        initialProgress={SAMPLE_ASSIGNMENT.progress}
        submitAction={submitAction}
      />,
    );

    await user.click(screen.getByRole("button", { name: /In Progress/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Could not save your progress update/i,
    );
    expect(
      screen.getByRole("button", { name: /Not Started/i }),
    ).toHaveAttribute("aria-pressed", "true");
  });
});

describe("AssignmentsBoard & SubmissionsBoard", () => {
  it("renders assignments, read-only faculty remarks, and empty state when filtered out", async () => {
    const user = userEvent.setup();

    render(
      <AssignmentsBoard
        assignments={[SAMPLE_ASSIGNMENT]}
        subjects={SUBJECTS}
      />,
    );

    expect(screen.getByText("Assignment 1: ER Modeling")).toBeInTheDocument();
    expect(
      screen.getByText(/Neat ER cardinality notation/i),
    ).toBeInTheDocument();
    expect(screen.getByText("er-sheet.pdf")).toBeInTheDocument();

    // Filter to Theory of Computation (no assignments) -> empty state
    await user.selectOptions(
      screen.getByLabelText(/Subject/i),
      SUBJECTS[1]!.id,
    );
    expect(
      screen.getByText(/No assignments match your filters/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Clear filters/i }));
    expect(screen.getByText("Assignment 1: ER Modeling")).toBeInTheDocument();
  });

  it("renders empty state on SubmissionsBoard when no submissions exist", () => {
    render(<SubmissionsBoard submissions={[]} subjects={SUBJECTS} />);
    expect(screen.getByText(/No submission records yet/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Official Faculty-Verified Record \(Read-Only\)/i),
    ).toBeInTheDocument();
  });

  it("displays consolidated verified marks and remarks on SubmissionsBoard", () => {
    const records: ConsolidatedSubmissionItem[] = [
      {
        id: "90000000-0000-4000-8000-000000000001",
        targetType: "lab_experiment",
        targetId: "60000000-0000-4000-8000-000000000001",
        title: "SQL DDL & Joins",
        experimentNumber: 1,
        subjectId: SUBJECTS[0]!.id,
        subjectCode: "4CS4-21",
        subjectName: "DBMS Lab",
        dueAt: "2027-03-12T12:00:00Z",
        maxMarks: 10,
        submissionStatus: "verified",
        marks: 9.5,
        facultyRemarks: "Verified in lab session.",
        verifiedAt: "2026-03-08T09:00:00Z",
        updatedAt: "2026-03-08T09:00:00Z",
        progressStatus: "completed",
      },
    ];

    render(<SubmissionsBoard submissions={records} subjects={SUBJECTS} />);
    expect(screen.getByText("SQL DDL & Joins")).toBeInTheDocument();
    expect(screen.getByText("Lab Exp 1")).toBeInTheDocument();
    expect(screen.getByText(/Verified in lab session/i)).toBeInTheDocument();
    expect(screen.getAllByText(/9\.5 \/ 10/).length).toBeGreaterThan(0);
  });
});

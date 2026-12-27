import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRefresh = vi.fn();
const mockCreateSemester = vi.fn();
const mockUpdateUserProfile = vi.fn();
const mockBulkAssignStudentSection = vi.fn();
const mockCreateTeacherMapping = vi.fn();
const mockDeleteTeacherMapping = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: mockRefresh,
  }),
}));

vi.mock("@/app/admin/actions", () => ({
  createSemester: (...args: unknown[]) => mockCreateSemester(...args),
  updateSemester: vi.fn(),
  setActiveSemester: vi.fn(),
  deleteSemester: vi.fn(),
  createSection: vi.fn(),
  updateSection: vi.fn(),
  deleteSection: vi.fn(),
  createSubject: vi.fn(),
  updateSubject: vi.fn(),
  deleteSubject: vi.fn(),
  updateUserProfile: (...args: unknown[]) => mockUpdateUserProfile(...args),
  bulkAssignStudentSection: (...args: unknown[]) =>
    mockBulkAssignStudentSection(...args),
  createTeacherMapping: (...args: unknown[]) =>
    mockCreateTeacherMapping(...args),
  deleteTeacherMapping: (...args: unknown[]) =>
    mockDeleteTeacherMapping(...args),
}));

import { AcademicsManager } from "@/components/admin/academics-manager";
import { MappingsManager } from "@/components/admin/mappings-manager";
import { UsersDirectory } from "@/components/admin/users-directory";
import type {
  AdminMappingItem,
  AdminSectionItem,
  AdminSemesterItem,
  AdminSubjectItem,
  AdminUserItem,
} from "@/lib/queries/admin-helpers";

const SEM_4_ID = "10000000-0000-4000-8000-000000000004";
const SEC_A_ID = "20000000-0000-4000-8000-000000000001";
const SEC_D_ID = "20000000-0000-4000-8000-000000000004";
const SUBJ_1_ID = "30000000-0000-4000-8000-000000000001";
const ADMIN_ID = "40000000-0000-4000-8000-000000000001";
const TEACHER_ID = "40000000-0000-4000-8000-000000000002";
const STUDENT_1_ID = "40000000-0000-4000-8000-000000000101";

const now = "2026-03-01T00:00:00Z";

const sampleSemesters: AdminSemesterItem[] = [
  {
    id: SEM_4_ID,
    academicYear: "2025-26",
    yearOfStudy: 2,
    semesterNumber: 4,
    name: "B.Tech 2nd Year — Semester 4",
    isActive: true,
    sectionCount: 2,
    subjectCount: 1,
    createdAt: now,
    updatedAt: now,
  },
];

const sampleSections: AdminSectionItem[] = [
  {
    id: SEC_A_ID,
    semesterId: SEM_4_ID,
    semesterName: "B.Tech 2nd Year — Semester 4",
    academicYear: "2025-26",
    semesterIsActive: true,
    code: "A",
    branch: "CS",
    displayName: "Section A — CS",
    isActive: true,
    studentCount: 1,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: SEC_D_ID,
    semesterId: SEM_4_ID,
    semesterName: "B.Tech 2nd Year — Semester 4",
    academicYear: "2025-26",
    semesterIsActive: true,
    code: "D",
    branch: "CS(R)",
    displayName: "Section D — CS(R)",
    isActive: true,
    studentCount: 0,
    createdAt: now,
    updatedAt: now,
  },
];

const sampleSubjects: AdminSubjectItem[] = [
  {
    id: SUBJ_1_ID,
    semesterId: SEM_4_ID,
    semesterName: "B.Tech 2nd Year — Semester 4",
    academicYear: "2025-26",
    semesterIsActive: true,
    code: "4CS4-05",
    name: "Database Management Systems",
    subjectType: "both",
    credits: 4,
    isActive: true,
    mappingCount: 1,
    createdAt: now,
    updatedAt: now,
  },
];

const sampleUsers: AdminUserItem[] = [
  {
    id: ADMIN_ID,
    email: "admin.synth@poornima.org",
    fullName: "System Admin",
    role: "admin",
    rollNumber: null,
    sectionId: null,
    sectionDisplayName: null,
    sectionSemesterName: null,
    department: "Administration",
    isActive: true,
    mappingCount: 0,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: TEACHER_ID,
    email: "faculty.synth@poornima.org",
    fullName: "Dr. Faculty One",
    role: "teacher",
    rollNumber: null,
    sectionId: null,
    sectionDisplayName: null,
    sectionSemesterName: null,
    department: "Computer Science & Engineering",
    isActive: true,
    mappingCount: 1,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: STUDENT_1_ID,
    email: "student1.synth@poornima.org",
    fullName: "Aarav Synth",
    role: "student",
    rollNumber: "PIET24CS001",
    sectionId: SEC_A_ID,
    sectionDisplayName: "Section A — CS",
    sectionSemesterName: "B.Tech 2nd Year — Semester 4",
    department: "Computer Science & Engineering",
    isActive: true,
    mappingCount: 0,
    createdAt: now,
    updatedAt: now,
  },
];

const sampleMappings: AdminMappingItem[] = [
  {
    id: "map-1",
    teacherId: TEACHER_ID,
    teacherName: "Dr. Faculty One",
    teacherEmail: "faculty.synth@poornima.org",
    teacherIsActive: true,
    subjectId: SUBJ_1_ID,
    subjectCode: "4CS4-05",
    subjectName: "Database Management Systems",
    subjectType: "both",
    sectionId: SEC_A_ID,
    sectionCode: "A",
    sectionDisplayName: "Section A — CS",
    semesterId: SEM_4_ID,
    semesterName: "B.Tech 2nd Year — Semester 4",
    academicYear: "2025-26",
    createdAt: now,
  },
];

describe("Admin UI Components", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("AcademicsManager switches tabs and creates a new semester", async () => {
    const user = userEvent.setup();
    mockCreateSemester.mockResolvedValue({ ok: true, data: { id: "sem-5" } });

    render(
      <AcademicsManager
        semesters={sampleSemesters}
        sections={sampleSections}
        subjects={sampleSubjects}
      />,
    );

    expect(
      screen.getByText("B.Tech 2nd Year — Semester 4"),
    ).toBeInTheDocument();

    // Open Add Semester form and submit
    await user.click(screen.getByRole("button", { name: /add semester/i }));
    await user.click(screen.getByRole("button", { name: /create semester/i }));

    await waitFor(() => {
      expect(mockCreateSemester).toHaveBeenCalledTimes(1);
    });
    expect(mockRefresh).toHaveBeenCalled();

    // Switch to Sections tab and verify Section D — CS(R) renders
    await user.click(screen.getByRole("tab", { name: /sections/i }));
    expect(screen.getByText("Section D — CS(R)")).toBeInTheDocument();

    // Switch to Subjects tab and verify subject renders
    await user.click(screen.getByRole("tab", { name: /subjects/i }));
    expect(
      screen.getByText("Database Management Systems"),
    ).toBeInTheDocument();
  });

  it("UsersDirectory enforces self-lockout UI guard on current admin and supports bulk student section assignment", async () => {
    const user = userEvent.setup();
    mockBulkAssignStudentSection.mockResolvedValue({
      ok: true,
      data: { updatedCount: 1 },
    });

    render(
      <UsersDirectory
        users={sampleUsers}
        sections={sampleSections}
        currentAdminId={ADMIN_ID}
      />,
    );

    // Current admin row shows protection badge
    expect(screen.getByText(/you \(protected\)/i)).toBeInTheDocument();

    // Opening editor on own admin row disables role & active controls
    const editButtons = screen.getAllByRole("button", { name: /^edit$/i });
    await user.click(editButtons[0]!);

    expect(screen.getByLabelText(/^role$/i)).toBeDisabled();
    expect(
      screen.getByLabelText(/active institutional account/i),
    ).toBeDisabled();

    // Select student for bulk section assignment
    await user.click(screen.getByLabelText(/select aarav synth/i));
    await user.selectOptions(
      screen.getByLabelText(/target section for bulk assignment/i),
      SEC_D_ID,
    );
    await user.click(screen.getByRole("button", { name: /apply section/i }));

    await waitFor(() => {
      expect(mockBulkAssignStudentSection).toHaveBeenCalledWith({
        studentIds: [STUDENT_1_ID],
        sectionId: SEC_D_ID,
      });
    });
  });

  it("MappingsManager supports multi-section assignment and unmapped gap pre-fill", async () => {
    const user = userEvent.setup();
    mockCreateTeacherMapping.mockResolvedValue({
      ok: true,
      data: { createdIds: ["map-2"], createdCount: 1, skippedCount: 0 },
    });

    render(
      <MappingsManager
        semesters={sampleSemesters}
        sections={sampleSections}
        subjects={sampleSubjects}
        teachers={sampleUsers.filter((u) => u.role === "teacher")}
        mappings={sampleMappings}
      />,
    );

    // Unmapped pair Section D — CS(R) appears in coverage gaps
    expect(
      screen.getByText(/unmapped subject-section pairs \(1\)/i),
    ).toBeInTheDocument();

    // Clicking Assign pre-fills Section D — CS(R)
    await user.click(screen.getByRole("button", { name: /^assign$/i }));
    await user.click(screen.getByRole("button", { name: /assign mapping/i }));

    await waitFor(() => {
      expect(mockCreateTeacherMapping).toHaveBeenCalledWith({
        teacherId: TEACHER_ID,
        subjectId: SUBJ_1_ID,
        sectionIds: [SEC_D_ID],
      });
    });
  });
});

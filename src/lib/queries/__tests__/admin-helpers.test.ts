import { describe, expect, it } from "vitest";
import {
  assembleAdminMappings,
  assembleAdminSections,
  assembleAdminSemesters,
  assembleAdminSubjects,
  assembleAdminUsers,
  computeAdminCourseworkAnalytics,
  computeAdminOverviewKpis,
  computeUnmappedSubjectSections,
  validateBulkAssignStudentSectionInput,
  validateCreateTeacherMappingInput,
  validateSectionInput,
  validateSemesterInput,
  validateSubjectInput,
  validateTeacherMappingCompatibility,
  validateUpdateUserProfileInput,
} from "@/lib/queries/admin-helpers";
import type {
  SectionRow,
  SemesterRow,
  SubjectRow,
} from "@/lib/queries/student-helpers";
import type {
  ProfileRow,
  TeacherMappingRow,
} from "@/lib/queries/teacher-helpers";

const SEM_4_ID = "10000000-0000-4000-8000-000000000004";
const SEM_3_ID = "10000000-0000-4000-8000-000000000003";
const SEC_A_ID = "20000000-0000-4000-8000-000000000001";
const SEC_D_ID = "20000000-0000-4000-8000-000000000004";
const SUBJ_1_ID = "30000000-0000-4000-8000-000000000001";
const ADMIN_ID = "40000000-0000-4000-8000-000000000001";
const TEACHER_ID = "40000000-0000-4000-8000-000000000002";
const STUDENT_1_ID = "40000000-0000-4000-8000-000000000101";
const STUDENT_2_ID = "40000000-0000-4000-8000-000000000102";

describe("admin-helpers validation", () => {
  it("validates semester inputs and derives year of study", () => {
    const ok = validateSemesterInput({
      academicYear: "2025-26",
      semesterNumber: 4,
      name: "B.Tech 2nd Year — Semester 4",
      isActive: true,
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data.yearOfStudy).toBe(2);
      expect(ok.data.isActive).toBe(true);
    }

    const badYear = validateSemesterInput({
      academicYear: "2025-28",
      semesterNumber: 4,
      name: "Invalid Year",
    });
    expect(badYear.ok).toBe(false);

    const badSem = validateSemesterInput({
      academicYear: "2025-26",
      semesterNumber: 9,
      name: "Semester 9",
    });
    expect(badSem.ok).toBe(false);
  });

  it("validates section inputs and normalizes code to uppercase", () => {
    const ok = validateSectionInput({
      semesterId: SEM_4_ID,
      code: " d ",
      branch: "CS(R)",
      displayName: "Section D — CS(R)",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data.code).toBe("D");
      expect(ok.data.branch).toBe("CS(R)");
      expect(ok.data.isActive).toBe(true);
    }

    const badSem = validateSectionInput({
      semesterId: "not-a-uuid",
      code: "A",
      branch: "CS",
      displayName: "Section A — CS",
    });
    expect(badSem.ok).toBe(false);
  });

  it("validates subject inputs including component enum and credit bounds", () => {
    const ok = validateSubjectInput({
      semesterId: SEM_4_ID,
      code: "4cs4-05",
      name: "Database Management Systems",
      subjectType: "both",
      credits: 4,
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data.code).toBe("4CS4-05");
      expect(ok.data.subjectType).toBe("both");
    }

    const badType = validateSubjectInput({
      semesterId: SEM_4_ID,
      code: "4CS4-05",
      name: "DBMS",
      subjectType: "seminar" as unknown as "theory",
    });
    expect(badType.ok).toBe(false);

    const badCredits = validateSubjectInput({
      semesterId: SEM_4_ID,
      code: "4CS4-05",
      name: "DBMS",
      subjectType: "theory",
      credits: 12,
    });
    expect(badCredits.ok).toBe(false);
  });

  it("enforces anti-self-lockout and section rules in updateUserProfile validation", () => {
    // Admin trying to demote themselves
    const selfDemote = validateUpdateUserProfileInput(
      {
        userId: ADMIN_ID,
        role: "teacher",
        sectionId: null,
        rollNumber: null,
        department: "Computer Science & Engineering",
        isActive: true,
      },
      ADMIN_ID,
    );
    expect(selfDemote.ok).toBe(false);
    if (!selfDemote.ok) {
      expect(selfDemote.error).toMatch(/self-lockout/i);
    }

    // Admin trying to deactivate themselves
    const selfDeactivate = validateUpdateUserProfileInput(
      {
        userId: ADMIN_ID,
        role: "admin",
        sectionId: null,
        rollNumber: null,
        department: "Computer Science & Engineering",
        isActive: false,
      },
      ADMIN_ID,
    );
    expect(selfDeactivate.ok).toBe(false);
    if (!selfDeactivate.ok) {
      expect(selfDeactivate.error).toMatch(/deactivate/i);
    }

    // Assigning a section to a teacher is rejected
    const teacherWithSection = validateUpdateUserProfileInput(
      {
        userId: TEACHER_ID,
        role: "teacher",
        sectionId: SEC_A_ID,
        rollNumber: null,
        department: "Computer Science & Engineering",
        isActive: true,
      },
      ADMIN_ID,
    );
    expect(teacherWithSection.ok).toBe(false);

    // Valid student update
    const validStudent = validateUpdateUserProfileInput(
      {
        userId: STUDENT_1_ID,
        role: "student",
        sectionId: SEC_D_ID,
        rollNumber: "piet24cs001",
        department: "Computer Science & Engineering",
        isActive: true,
      },
      ADMIN_ID,
    );
    expect(validStudent.ok).toBe(true);
    if (validStudent.ok) {
      expect(validStudent.data.rollNumber).toBe("PIET24CS001");
      expect(validStudent.data.sectionId).toBe(SEC_D_ID);
    }
  });

  it("validates bulk student section assignment inputs", () => {
    const empty = validateBulkAssignStudentSectionInput({
      studentIds: [],
      sectionId: SEC_A_ID,
    });
    expect(empty.ok).toBe(false);

    const valid = validateBulkAssignStudentSectionInput({
      studentIds: [STUDENT_1_ID, STUDENT_2_ID, STUDENT_1_ID],
      sectionId: SEC_A_ID,
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.studentIds).toEqual([STUDENT_1_ID, STUDENT_2_ID]);
    }
  });

  it("validates teacher-subject-section mapping compatibility, same-semester rule, and duplicates", () => {
    const inputCheck = validateCreateTeacherMappingInput({
      teacherId: TEACHER_ID,
      subjectId: SUBJ_1_ID,
      sectionIds: [SEC_A_ID, SEC_D_ID],
    });
    expect(inputCheck.ok).toBe(true);

    // Cross-semester mismatch rejected
    const crossSemester = validateTeacherMappingCompatibility({
      teacher: { id: TEACHER_ID, role: "teacher", is_active: true },
      subject: { id: SUBJ_1_ID, semester_id: SEM_4_ID },
      sections: [
        { id: SEC_A_ID, semester_id: SEM_4_ID },
        { id: SEC_D_ID, semester_id: SEM_3_ID },
      ],
      requestedSectionIds: [SEC_A_ID, SEC_D_ID],
      existingMappedSectionIds: [],
    });
    expect(crossSemester.ok).toBe(false);
    if (!crossSemester.ok) {
      expect(crossSemester.error).toMatch(/same semester/i);
    }

    // Duplicate skipped when partially mapped
    const partial = validateTeacherMappingCompatibility({
      teacher: { id: TEACHER_ID, role: "teacher", is_active: true },
      subject: { id: SUBJ_1_ID, semester_id: SEM_4_ID },
      sections: [
        { id: SEC_A_ID, semester_id: SEM_4_ID },
        { id: SEC_D_ID, semester_id: SEM_4_ID },
      ],
      requestedSectionIds: [SEC_A_ID, SEC_D_ID],
      existingMappedSectionIds: [SEC_A_ID],
    });
    expect(partial.ok).toBe(true);
    if (partial.ok) {
      expect(partial.data.newSectionIds).toEqual([SEC_D_ID]);
      expect(partial.data.skippedSectionIds).toEqual([SEC_A_ID]);
    }

    // All duplicates rejected
    const allDupes = validateTeacherMappingCompatibility({
      teacher: { id: TEACHER_ID, role: "teacher", is_active: true },
      subject: { id: SUBJ_1_ID, semester_id: SEM_4_ID },
      sections: [{ id: SEC_A_ID, semester_id: SEM_4_ID }],
      requestedSectionIds: [SEC_A_ID],
      existingMappedSectionIds: [SEC_A_ID],
    });
    expect(allDupes.ok).toBe(false);
  });

  it("assembles admin datasets, unmapped subject-sections, and overview KPIs", () => {
    const now = "2026-03-01T00:00:00Z";
    const semesters: SemesterRow[] = [
      {
        id: SEM_4_ID,
        academic_year: "2025-26",
        year_of_study: 2,
        semester_number: 4,
        name: "B.Tech 2nd Year — Semester 4",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
    ];
    const sections: SectionRow[] = [
      {
        id: SEC_A_ID,
        semester_id: SEM_4_ID,
        code: "A",
        branch: "CS",
        display_name: "Section A — CS",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: SEC_D_ID,
        semester_id: SEM_4_ID,
        code: "D",
        branch: "CS(R)",
        display_name: "Section D — CS(R)",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
    ];
    const subjects: SubjectRow[] = [
      {
        id: SUBJ_1_ID,
        semester_id: SEM_4_ID,
        code: "4CS4-05",
        name: "Database Management Systems",
        subject_type: "both",
        credits: 4,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
    ];
    const profiles: ProfileRow[] = [
      {
        id: ADMIN_ID,
        email: "admin@poornima.org",
        full_name: "Admin User",
        role: "admin",
        roll_number: null,
        section_id: null,
        department: "CSE",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: TEACHER_ID,
        email: "faculty@poornima.org",
        full_name: "Dr. Faculty",
        role: "teacher",
        roll_number: null,
        section_id: null,
        department: "CSE",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: STUDENT_1_ID,
        email: "student1@poornima.org",
        full_name: "Student One",
        role: "student",
        roll_number: "PIET24CS001",
        section_id: SEC_A_ID,
        department: "CSE",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: STUDENT_2_ID,
        email: "student2@poornima.org",
        full_name: "Student Two",
        role: "student",
        roll_number: "PIET24CS002",
        section_id: null,
        department: "CSE",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
    ];
    const mappingRows: TeacherMappingRow[] = [
      {
        id: "map-1",
        teacher_id: TEACHER_ID,
        subject_id: SUBJ_1_ID,
        section_id: SEC_A_ID,
        created_at: now,
      },
    ];

    const assembledSemesters = assembleAdminSemesters(
      semesters,
      sections,
      subjects,
    );
    const assembledSections = assembleAdminSections(
      sections,
      semesters,
      profiles,
    );
    const assembledSubjects = assembleAdminSubjects(
      subjects,
      semesters,
      mappingRows,
    );
    const assembledUsers = assembleAdminUsers(
      profiles,
      sections,
      semesters,
      mappingRows,
    );
    const assembledMappings = assembleAdminMappings(
      mappingRows,
      profiles,
      subjects,
      sections,
      semesters,
    );
    const unmapped = computeUnmappedSubjectSections(
      assembledSemesters,
      assembledSections,
      assembledSubjects,
      assembledMappings,
    );
    const kpis = computeAdminOverviewKpis(
      assembledSemesters,
      assembledSections,
      assembledSubjects,
      assembledUsers,
      assembledMappings,
      unmapped,
    );

    expect(unmapped).toHaveLength(1);
    expect(unmapped[0]?.sectionId).toBe(SEC_D_ID);
    expect(kpis.activeStudents).toBe(2);
    expect(kpis.unassignedStudents).toBe(1);
    expect(kpis.activeTeachers).toBe(1);
    expect(kpis.activeAdmins).toBe(1);
    expect(kpis.unmappedSubjectSectionsCount).toBe(1);

    const analytics = computeAdminCourseworkAnalytics({
      sections: assembledSections,
      activeSemesterId: SEM_4_ID,
      now: new Date("2026-04-10T12:00:00Z"),
      assignments: [
        {
          id: "a-1",
          subject_id: SUBJ_1_ID,
          section_id: SEC_A_ID,
          created_by: TEACHER_ID,
          title: "Unit 1",
          description: null,
          instructions: null,
          due_at: "2026-04-08T12:00:00Z",
          max_marks: 10,
          is_published: true,
          created_at: now,
          updated_at: now,
        },
      ],
      labs: [],
      submissions: [
        {
          id: "sub-1",
          student_id: STUDENT_1_ID,
          assignment_id: "a-1",
          lab_experiment_id: null,
          status: "verified",
          marks: 9,
          faculty_remarks: "Good",
          verified_by: TEACHER_ID,
          verified_at: now,
          created_at: now,
          updated_at: now,
        },
      ],
    });

    expect(analytics.publishedAssignmentsCount).toBe(1);
    expect(analytics.totalVerifiedSubmissions).toBe(1);
    expect(analytics.overallVerificationRate).toBe(100);
    expect(analytics.overdueCourseworkCount).toBe(0);
    expect(analytics.sectionBreakdown).toHaveLength(2);
  });
});

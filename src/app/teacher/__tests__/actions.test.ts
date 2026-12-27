import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRevalidatePath = vi.fn();
const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockHasSupabasePublicEnv = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock("@/lib/supabase/env", () => ({
  hasSupabasePublicEnv: () => mockHasSupabasePublicEnv(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: mockFrom,
    storage: {
      from: vi.fn(() => ({
        remove: vi.fn().mockResolvedValue({ data: [], error: null }),
      })),
    },
  })),
}));

import {
  bulkVerifySubmissions,
  createAssignment,
  deleteAssignment,
  verifyStudentSubmission,
} from "@/app/teacher/actions";

const TEACHER_ID = "30000000-0000-4000-8000-000000000001";
const SUBJECT_ID = "10000000-0000-4000-8000-000000000001";
const SEC_A_ID = "20000000-0000-4000-8000-000000000001";
const SEC_B_ID = "20000000-0000-4000-8000-000000000002";
const ASSIGN_ID = "50000000-0000-4000-8000-000000000001";
const STU_1 = "40000000-0000-4000-8000-000000000101";
const STU_2 = "40000000-0000-4000-8000-000000000102";

function mockActiveTeacherAuth() {
  mockGetUser.mockResolvedValue({
    data: { user: { id: TEACHER_ID, email: "faculty.synth1@poornima.org" } },
    error: null,
  });
}

describe("Teacher Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasSupabasePublicEnv.mockReturnValue(true);
  });

  it("createAssignment publishes across multiple assigned sections and revalidates paths", async () => {
    mockActiveTeacherAuth();

    const mockInsert = vi.fn(() => ({
      select: vi.fn().mockResolvedValue({
        data: [{ id: "a-1" }, { id: "a-2" }],
        error: null,
      }),
    }));

    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: TEACHER_ID, role: "teacher", is_active: true },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "teacher_subject_sections") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                in: vi.fn().mockResolvedValue({
                  data: [{ section_id: SEC_A_ID }, { section_id: SEC_B_ID }],
                  error: null,
                }),
              })),
            })),
          })),
        };
      }
      if (table === "assignments") {
        return { insert: mockInsert };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const result = await createAssignment({
      subjectId: SUBJECT_ID,
      sectionIds: [SEC_A_ID, SEC_B_ID],
      title: "Unit 3 — Indexing & Hashing",
      maxMarks: 10,
      isPublished: true,
    });

    expect(result.ok).toBe(true);
    expect(result.data?.count).toBe(2);
    expect(mockInsert).toHaveBeenCalledTimes(1);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/teacher/assignments");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/student/assignments");
  });

  it("createAssignment rejects if any selected section is not assigned to the teacher", async () => {
    mockActiveTeacherAuth();

    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: TEACHER_ID, role: "teacher", is_active: true },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "teacher_subject_sections") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                in: vi.fn().mockResolvedValue({
                  data: [{ section_id: SEC_A_ID }], // SEC_B_ID missing!
                  error: null,
                }),
              })),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const result = await createAssignment({
      subjectId: SUBJECT_ID,
      sectionIds: [SEC_A_ID, SEC_B_ID],
      title: "Unauthorized Section Test",
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("not assigned");
  });

  it("verifyStudentSubmission rejects marks exceeding assignment max_marks", async () => {
    mockActiveTeacherAuth();

    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: TEACHER_ID, role: "teacher", is_active: true },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "assignments") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: ASSIGN_ID,
                  subject_id: SUBJECT_ID,
                  section_id: SEC_A_ID,
                  max_marks: 10,
                },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "teacher_subject_sections") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                in: vi.fn().mockResolvedValue({
                  data: [{ section_id: SEC_A_ID }],
                  error: null,
                }),
              })),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const result = await verifyStudentSubmission({
      targetType: "assignment",
      targetId: ASSIGN_ID,
      studentId: STU_1,
      status: "verified",
      marks: 12,
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("cannot exceed maximum marks (10)");
  });

  it("verifyStudentSubmission inserts verified submission for student in target section", async () => {
    mockActiveTeacherAuth();

    let profileCalls = 0;
    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        profileCalls += 1;
        if (profileCalls === 1) {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: TEACHER_ID, role: "teacher", is_active: true },
                  error: null,
                }),
              })),
            })),
          };
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: STU_1,
                  role: "student",
                  section_id: SEC_A_ID,
                  is_active: true,
                },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "assignments") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: ASSIGN_ID,
                  subject_id: SUBJECT_ID,
                  section_id: SEC_A_ID,
                  max_marks: 10,
                },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "teacher_subject_sections") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                in: vi.fn().mockResolvedValue({
                  data: [{ section_id: SEC_A_ID }],
                  error: null,
                }),
              })),
            })),
          })),
        };
      }
      if (table === "submissions") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: null,
                  error: null,
                }),
              })),
            })),
          })),
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({
                data: {
                  id: "sub-new",
                  status: "verified",
                  marks: 9.5,
                  faculty_remarks: "Neat work",
                  verified_by: TEACHER_ID,
                  verified_at: "2026-03-14T10:00:00Z",
                  updated_at: "2026-03-14T10:00:00Z",
                },
                error: null,
              }),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const result = await verifyStudentSubmission({
      targetType: "assignment",
      targetId: ASSIGN_ID,
      studentId: STU_1,
      status: "verified",
      marks: 9.5,
      facultyRemarks: "Neat work",
    });

    expect(result.ok).toBe(true);
    expect(result.data?.status).toBe("verified");
    expect(result.data?.marks).toBe(9.5);
    expect(result.data?.verifiedBy).toBe(TEACHER_ID);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/teacher/submissions");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/student/submissions");
  });

  it("bulkVerifySubmissions rejects if any selected student is outside the target section", async () => {
    mockActiveTeacherAuth();

    let profileCalls = 0;
    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        profileCalls += 1;
        if (profileCalls === 1) {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: TEACHER_ID, role: "teacher", is_active: true },
                  error: null,
                }),
              })),
            })),
          };
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                eq: vi.fn(() => ({
                  in: vi.fn().mockResolvedValue({
                    data: [{ id: STU_1 }], // STU_2 not in section!
                    error: null,
                  }),
                })),
              })),
            })),
          })),
        };
      }
      if (table === "assignments") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: ASSIGN_ID,
                  subject_id: SUBJECT_ID,
                  section_id: SEC_A_ID,
                  max_marks: 10,
                },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "teacher_subject_sections") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                in: vi.fn().mockResolvedValue({
                  data: [{ section_id: SEC_A_ID }],
                  error: null,
                }),
              })),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const result = await bulkVerifySubmissions({
      targetType: "assignment",
      targetId: ASSIGN_ID,
      studentIds: [STU_1, STU_2],
      status: "verified",
      marks: 9,
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("do not belong to the target section");
  });

  it("bulkVerifySubmissions updates existing rows and inserts missing rows in one call", async () => {
    mockActiveTeacherAuth();

    let profileCalls = 0;
    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        profileCalls += 1;
        if (profileCalls === 1) {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: TEACHER_ID, role: "teacher", is_active: true },
                  error: null,
                }),
              })),
            })),
          };
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                eq: vi.fn(() => ({
                  in: vi.fn().mockResolvedValue({
                    data: [{ id: STU_1 }, { id: STU_2 }],
                    error: null,
                  }),
                })),
              })),
            })),
          })),
        };
      }
      if (table === "assignments") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: ASSIGN_ID,
                  subject_id: SUBJECT_ID,
                  section_id: SEC_A_ID,
                  max_marks: 10,
                },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "teacher_subject_sections") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                in: vi.fn().mockResolvedValue({
                  data: [{ section_id: SEC_A_ID }],
                  error: null,
                }),
              })),
            })),
          })),
        };
      }
      if (table === "submissions") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              in: vi.fn().mockResolvedValue({
                data: [
                  {
                    id: "sub-existing-1",
                    student_id: STU_1,
                    marks: 8,
                    faculty_remarks: null,
                  },
                ],
                error: null,
              }),
            })),
          })),
          update: vi.fn(() => ({
            in: vi.fn(() => ({
              select: vi.fn().mockResolvedValue({
                data: [
                  {
                    id: "sub-existing-1",
                    student_id: STU_1,
                    status: "verified",
                    marks: 9,
                    faculty_remarks: "Verified in lab",
                    verified_by: TEACHER_ID,
                    verified_at: "2026-03-15T10:00:00Z",
                    updated_at: "2026-03-15T10:00:00Z",
                  },
                ],
                error: null,
              }),
            })),
          })),
          insert: vi.fn(() => ({
            select: vi.fn().mockResolvedValue({
              data: [
                {
                  id: "sub-new-2",
                  student_id: STU_2,
                  status: "verified",
                  marks: 9,
                  faculty_remarks: "Verified in lab",
                  verified_by: TEACHER_ID,
                  verified_at: "2026-03-15T10:00:00Z",
                  updated_at: "2026-03-15T10:00:00Z",
                },
              ],
              error: null,
            }),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const result = await bulkVerifySubmissions({
      targetType: "assignment",
      targetId: ASSIGN_ID,
      studentIds: [STU_1, STU_2],
      status: "verified",
      marks: 9,
      facultyRemarks: "Verified in lab",
    });

    expect(result.ok).toBe(true);
    expect(result.data?.updatedCount).toBe(2);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/teacher/submissions");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/student/submissions");
  });

  it("deleteAssignment refuses deletion when historical submissions or progress exist", async () => {
    mockActiveTeacherAuth();

    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: TEACHER_ID, role: "teacher", is_active: true },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "assignments") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: ASSIGN_ID,
                  subject_id: SUBJECT_ID,
                  section_id: SEC_A_ID,
                },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "teacher_subject_sections") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                in: vi.fn().mockResolvedValue({
                  data: [{ section_id: SEC_A_ID }],
                  error: null,
                }),
              })),
            })),
          })),
        };
      }
      if (table === "submissions") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              limit: vi.fn().mockResolvedValue({
                data: [{ id: "sub-hist-1" }],
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "student_task_progress") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              limit: vi.fn().mockResolvedValue({
                data: [],
                error: null,
              }),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const result = await deleteAssignment({ id: ASSIGN_ID });
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/Unpublish/i);
  });
});

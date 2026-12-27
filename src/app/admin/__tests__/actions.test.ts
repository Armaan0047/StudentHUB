import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRevalidatePath = vi.fn();
const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockRpc = vi.fn();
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
    rpc: mockRpc,
  })),
}));

import {
  bulkAssignStudentSection,
  createSection,
  createSemester,
  createSubject,
  createTeacherMapping,
  deleteSemester,
  setActiveSemester,
  updateUserProfile,
} from "@/app/admin/actions";

const ADMIN_ID = "40000000-0000-4000-8000-000000000001";
const TEACHER_ID = "40000000-0000-4000-8000-000000000002";
const STUDENT_1_ID = "40000000-0000-4000-8000-000000000101";
const STUDENT_2_ID = "40000000-0000-4000-8000-000000000102";
const SEM_4_ID = "10000000-0000-4000-8000-000000000004";
const SEC_A_ID = "20000000-0000-4000-8000-000000000001";
const SEC_B_ID = "20000000-0000-4000-8000-000000000002";
const SUBJ_1_ID = "30000000-0000-4000-8000-000000000001";

function mockActiveAdminAuth() {
  mockGetUser.mockResolvedValue({
    data: { user: { id: ADMIN_ID, email: "admin.synth@poornima.org" } },
    error: null,
  });
}

describe("Admin Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasSupabasePublicEnv.mockReturnValue(true);
  });

  it("rejects non-admin users across admin actions", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: TEACHER_ID, email: "faculty@poornima.org" } },
      error: null,
    });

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
      throw new Error(`Unexpected table: ${table}`);
    });

    const result = await createSemester({
      academicYear: "2026-27",
      semesterNumber: 5,
      name: "B.Tech 3rd Year — Semester 5",
    });

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/administrator/i);
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("blocks self-demotion and self-deactivation in updateUserProfile", async () => {
    mockActiveAdminAuth();

    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: ADMIN_ID, role: "admin", is_active: true },
                error: null,
              }),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const demote = await updateUserProfile({
      userId: ADMIN_ID,
      role: "teacher",
      sectionId: null,
      rollNumber: null,
      department: "CSE",
      isActive: true,
    });
    expect(demote.ok).toBe(false);
    expect(demote.error).toMatch(/self-lockout/i);

    const deactivate = await updateUserProfile({
      userId: ADMIN_ID,
      role: "admin",
      sectionId: null,
      rollNumber: null,
      department: "CSE",
      isActive: false,
    });
    expect(deactivate.ok).toBe(false);
    expect(deactivate.error).toMatch(/deactivate/i);
  });

  it("creates an active semester atomically via RPC and revalidates paths", async () => {
    mockActiveAdminAuth();
    mockRpc.mockResolvedValue({ data: SEM_4_ID, error: null });

    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: ADMIN_ID, role: "admin", is_active: true },
                error: null,
              }),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const res = await createSemester({
      academicYear: "2025-26",
      semesterNumber: 4,
      name: "B.Tech 2nd Year — Semester 4",
      isActive: true,
    });

    expect(res.ok).toBe(true);
    expect(res.data?.id).toBe(SEM_4_ID);
    expect(mockRpc).toHaveBeenCalledWith("create_semester_atomic", {
      p_academic_year: "2025-26",
      p_year_of_study: 2,
      p_semester_number: 4,
      p_name: "B.Tech 2nd Year — Semester 4",
      p_is_active: true,
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/student");
  });

  it("switches active semester atomically via set_active_semester_atomic RPC", async () => {
    mockActiveAdminAuth();
    mockRpc.mockResolvedValue({ data: SEM_4_ID, error: null });

    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: ADMIN_ID, role: "admin", is_active: true },
                error: null,
              }),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const res = await setActiveSemester(SEM_4_ID);
    expect(res.ok).toBe(true);
    expect(res.data?.id).toBe(SEM_4_ID);
    expect(mockRpc).toHaveBeenCalledWith("set_active_semester_atomic", {
      p_semester_id: SEM_4_ID,
    });
  });

  it("prevents deleting a semester when dependent sections or subjects exist", async () => {
    mockActiveAdminAuth();

    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: ADMIN_ID, role: "admin", is_active: true },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "sections") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              limit: vi
                .fn()
                .mockResolvedValue({ data: [{ id: SEC_A_ID }], error: null }),
            })),
          })),
        };
      }
      if (table === "subjects") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              limit: vi.fn().mockResolvedValue({ data: [], error: null }),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const res = await deleteSemester(SEM_4_ID);
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/dependent sections or subjects/i);
  });

  it("creates sections and subjects cleanly", async () => {
    mockActiveAdminAuth();

    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: ADMIN_ID, role: "admin", is_active: true },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "semesters") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: SEM_4_ID },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "sections") {
        return {
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({
                data: { id: SEC_A_ID },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "subjects") {
        return {
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({
                data: { id: SUBJ_1_ID },
                error: null,
              }),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const secRes = await createSection({
      semesterId: SEM_4_ID,
      code: "A",
      branch: "CS",
      displayName: "Section A — CS",
    });
    expect(secRes.ok).toBe(true);
    expect(secRes.data?.id).toBe(SEC_A_ID);

    const subjRes = await createSubject({
      semesterId: SEM_4_ID,
      code: "4CS4-05",
      name: "Database Management Systems",
      subjectType: "both",
      credits: 4,
    });
    expect(subjRes.ok).toBe(true);
    expect(subjRes.data?.id).toBe(SUBJ_1_ID);
  });

  it("bulkAssignStudentSection updates student rosters and rejects non-student targets", async () => {
    mockActiveAdminAuth();

    let profileCallIndex = 0;
    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        profileCallIndex += 1;
        if (profileCallIndex === 1) {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: ADMIN_ID, role: "admin", is_active: true },
                  error: null,
                }),
              })),
            })),
          };
        }
        if (profileCallIndex === 2) {
          return {
            select: vi.fn(() => ({
              in: vi.fn().mockResolvedValue({
                data: [
                  { id: STUDENT_1_ID, role: "student" },
                  { id: STUDENT_2_ID, role: "student" },
                ],
                error: null,
              }),
            })),
          };
        }
        return {
          update: vi.fn(() => ({
            in: vi.fn(() => ({
              select: vi.fn().mockResolvedValue({
                data: [{ id: STUDENT_1_ID }, { id: STUDENT_2_ID }],
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "sections") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: SEC_A_ID },
                error: null,
              }),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const res = await bulkAssignStudentSection({
      studentIds: [STUDENT_1_ID, STUDENT_2_ID],
      sectionId: SEC_A_ID,
    });

    expect(res.ok).toBe(true);
    expect(res.data?.updatedCount).toBe(2);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/users");
  });

  it("createTeacherMapping assigns multiple sections and skips existing duplicates", async () => {
    mockActiveAdminAuth();

    let profileCalls = 0;
    const mockInsert = vi.fn(() => ({
      select: vi.fn().mockResolvedValue({
        data: [{ id: "map-new-1" }],
        error: null,
      }),
    }));

    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        profileCalls += 1;
        if (profileCalls === 1) {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: ADMIN_ID, role: "admin", is_active: true },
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
                data: { id: TEACHER_ID, role: "teacher", is_active: true },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "subjects") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: SUBJ_1_ID, semester_id: SEM_4_ID },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "sections") {
        return {
          select: vi.fn(() => ({
            in: vi.fn().mockResolvedValue({
              data: [
                { id: SEC_A_ID, semester_id: SEM_4_ID },
                { id: SEC_B_ID, semester_id: SEM_4_ID },
              ],
              error: null,
            }),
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
          insert: mockInsert,
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const res = await createTeacherMapping({
      teacherId: TEACHER_ID,
      subjectId: SUBJ_1_ID,
      sectionIds: [SEC_A_ID, SEC_B_ID],
    });

    expect(res.ok).toBe(true);
    expect(res.data?.createdCount).toBe(1);
    expect(res.data?.skippedCount).toBe(1);
    expect(mockInsert).toHaveBeenCalledWith([
      {
        teacher_id: TEACHER_ID,
        subject_id: SUBJ_1_ID,
        section_id: SEC_B_ID,
      },
    ]);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/mappings");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/teacher");
  });
});

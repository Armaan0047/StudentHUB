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
  })),
}));

import { updateStudentTaskProgress } from "@/app/student/actions";

const VALID_ASSIGNMENT_ID = "50000000-0000-4000-8000-000000000001";
const STUDENT_ID = "40000000-0000-4000-8000-000000000101";

describe("updateStudentTaskProgress Server Action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasSupabasePublicEnv.mockReturnValue(true);
  });

  it("rejects invalid payload before touching Supabase", async () => {
    const result = await updateStudentTaskProgress({
      targetType: "assignment",
      targetId: "not-a-uuid",
      status: "completed",
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("Invalid task identifier");
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  it("rejects non-@poornima.org or unauthenticated sessions", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: STUDENT_ID, email: "student@gmail.com" } },
      error: null,
    });

    const result = await updateStudentTaskProgress({
      targetType: "assignment",
      targetId: VALID_ASSIGNMENT_ID,
      status: "in_progress",
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("@poornima.org");
  });

  it("rejects non-student roles (e.g., teacher)", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: STUDENT_ID, email: "faculty.synth1@poornima.org" } },
      error: null,
    });

    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: STUDENT_ID, role: "teacher", is_active: true },
                error: null,
              }),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table access: ${table}`);
    });

    const result = await updateStudentTaskProgress({
      targetType: "assignment",
      targetId: VALID_ASSIGNMENT_ID,
      status: "completed",
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("Only active student accounts");
  });

  it("inserts into student_task_progress only (never submissions) and revalidates student paths", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: { id: STUDENT_ID, email: "student.synth.a01@poornima.org" },
      },
      error: null,
    });

    const accessedTables: string[] = [];

    mockFrom.mockImplementation((table: string) => {
      accessedTables.push(table);
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: STUDENT_ID, role: "student", is_active: true },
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
                  id: "80000000-0000-4000-8000-000000000001",
                  status: "completed",
                  personal_notes: "Done with ER diagram",
                  completed_at: "2026-03-10T10:00:00Z",
                  updated_at: "2026-03-10T10:00:00Z",
                },
                error: null,
              }),
            })),
          })),
        };
      }

      throw new Error(`Forbidden table accessed: ${table}`);
    });

    const result = await updateStudentTaskProgress({
      targetType: "assignment",
      targetId: VALID_ASSIGNMENT_ID,
      status: "completed",
      personalNotes: "  Done with ER diagram  ",
    });

    expect(result.ok).toBe(true);
    expect(result.data?.status).toBe("completed");
    expect(result.data?.personalNotes).toBe("Done with ER diagram");
    expect(accessedTables).not.toContain("submissions");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/student");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/student/assignments");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/student/labs");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/student/submissions");
  });
});

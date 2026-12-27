import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockHasSupabasePublicEnv = vi.fn<() => boolean>();
const mockCreateSupabaseServerClient = vi.fn();

vi.mock("@/lib/supabase/env", () => ({
  hasSupabasePublicEnv: () => mockHasSupabasePublicEnv(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () => mockCreateSupabaseServerClient(),
}));

import { GET } from "@/app/api/teacher/submissions/export/route";

const VALID_ASSIGNMENT_ID = "11111111-1111-4111-8111-111111111111";
const SUBJECT_ID = "22222222-2222-4222-8222-222222222222";
const SECTION_ID = "33333333-3333-4333-8333-333333333333";

function makeRequest(query: string) {
  return new NextRequest(
    `https://studenthub.piet.edu/api/teacher/submissions/export${query}`,
    { method: "GET" },
  );
}

function createSupabaseMock(options: {
  user?: { id: string; email: string } | null;
  profile?: { id: string; role: string; is_active: boolean } | null;
  assignment?: {
    id: string;
    subject_id: string;
    section_id: string;
    title: string;
    max_marks: number | null;
  } | null;
  mapping?: { id: string } | null;
  students?: Array<{
    id: string;
    full_name: string;
    email: string;
    roll_number: string | null;
    section_id: string | null;
  }>;
  submissions?: Array<Record<string, unknown>>;
}) {
  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: options.user ?? null },
        error: null,
      }),
    },
    from: vi.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn((cols: string) => {
            if (cols.includes("full_name")) {
              return {
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    eq: vi.fn().mockReturnValue({
                      order: vi.fn().mockReturnValue({
                        order: vi.fn().mockResolvedValue({
                          data: options.students ?? [],
                          error: null,
                        }),
                      }),
                    }),
                  }),
                }),
              };
            }
            return {
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: options.profile ?? null,
                  error: null,
                }),
              }),
            };
          }),
        };
      }

      if (table === "assignments") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: options.assignment ?? null,
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === "teacher_subject_sections") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: options.mapping ?? null,
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }

      if (table === "subjects") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { code: "4CS4-05", name: "DBMS" },
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === "sections") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { code: "A", display_name: "Section A — CS" },
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === "submissions") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({
              data: options.submissions ?? [],
              error: null,
            }),
          }),
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    }),
  };
}

describe("GET /api/teacher/submissions/export", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasSupabasePublicEnv.mockReturnValue(true);
  });

  it("rejects invalid targetType or targetId with 400 and Cache-Control: no-store, private", async () => {
    const res = await GET(makeRequest("?targetType=invalid&targetId=not-a-uuid"));
    expect(res.status).toBe(400);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
  });

  it("rejects unauthenticated requests with 401 and no-store header", async () => {
    mockCreateSupabaseServerClient.mockResolvedValue(
      createSupabaseMock({ user: null }),
    );
    const res = await GET(
      makeRequest(`?targetType=assignment&targetId=${VALID_ASSIGNMENT_ID}`),
    );
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
  });

  it("rejects non-@poornima.org accounts and student accounts with 403", async () => {
    mockCreateSupabaseServerClient.mockResolvedValue(
      createSupabaseMock({
        user: { id: "u-ext", email: "faculty@gmail.com" },
      }),
    );
    const extRes = await GET(
      makeRequest(`?targetType=assignment&targetId=${VALID_ASSIGNMENT_ID}`),
    );
    expect(extRes.status).toBe(403);
    expect(extRes.headers.get("Cache-Control")).toBe("no-store, private");

    mockCreateSupabaseServerClient.mockResolvedValue(
      createSupabaseMock({
        user: { id: "u-stu", email: "student.synth@poornima.org" },
        profile: { id: "u-stu", role: "student", is_active: true },
      }),
    );
    const stuRes = await GET(
      makeRequest(`?targetType=assignment&targetId=${VALID_ASSIGNMENT_ID}`),
    );
    expect(stuRes.status).toBe(403);
    expect(stuRes.headers.get("Cache-Control")).toBe("no-store, private");
  });

  it("rejects a teacher who is not mapped to the coursework subject and section with 403", async () => {
    mockCreateSupabaseServerClient.mockResolvedValue(
      createSupabaseMock({
        user: { id: "u-teacher", email: "faculty.synth@poornima.org" },
        profile: { id: "u-teacher", role: "teacher", is_active: true },
        assignment: {
          id: VALID_ASSIGNMENT_ID,
          subject_id: SUBJECT_ID,
          section_id: SECTION_ID,
          title: "Unit 1 Assignment",
          max_marks: 10,
        },
        mapping: null,
      }),
    );

    const res = await GET(
      makeRequest(`?targetType=assignment&targetId=${VALID_ASSIGNMENT_ID}`),
    );
    expect(res.status).toBe(403);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
  });

  it("exports formula-sanitized CSV with attachment disposition and no-store headers for mapped teacher", async () => {
    mockCreateSupabaseServerClient.mockResolvedValue(
      createSupabaseMock({
        user: { id: "u-teacher", email: "faculty.synth@poornima.org" },
        profile: { id: "u-teacher", role: "teacher", is_active: true },
        assignment: {
          id: VALID_ASSIGNMENT_ID,
          subject_id: SUBJECT_ID,
          section_id: SECTION_ID,
          title: "Unit 1 Assignment",
          max_marks: 10,
        },
        mapping: { id: "map-1" },
        students: [
          {
            id: "stu-1",
            full_name: "Synthetic Student A01",
            email: "student.a01@poornima.org",
            roll_number: "PIET24CS001",
            section_id: SECTION_ID,
          },
        ],
        submissions: [
          {
            id: "sub-1",
            student_id: "stu-1",
            assignment_id: VALID_ASSIGNMENT_ID,
            lab_experiment_id: null,
            status: "verified",
            marks: 9,
            faculty_remarks: "=SUM(1,2)",
            verified_by: "u-teacher",
            verified_at: "2026-03-10T09:00:00Z",
            updated_at: "2026-03-10T09:00:00Z",
          },
        ],
      }),
    );

    const res = await GET(
      makeRequest(`?targetType=assignment&targetId=${VALID_ASSIGNMENT_ID}`),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
    expect(res.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("Content-Disposition")).toMatch(
      /^attachment; filename="studenthub-4cs4-05-sec-a-assignment-unit-1-assignment\.csv"$/,
    );

    const body = await res.text();
    expect(body).toContain("Roll Number,Student Name,Email");
    expect(body).toContain("PIET24CS001,Synthetic Student A01");
    expect(body).toContain("\"'=SUM(1,2)\"");
  });

  it("allows an active @poornima.org admin to export CSV without a teacher mapping row", async () => {
    mockCreateSupabaseServerClient.mockResolvedValue(
      createSupabaseMock({
        user: { id: "u-admin", email: "admin.synth@poornima.org" },
        profile: { id: "u-admin", role: "admin", is_active: true },
        assignment: {
          id: VALID_ASSIGNMENT_ID,
          subject_id: SUBJECT_ID,
          section_id: SECTION_ID,
          title: "Unit 1 Assignment",
          max_marks: 10,
        },
        mapping: null,
        students: [],
        submissions: [],
      }),
    );

    const res = await GET(
      makeRequest(`?targetType=assignment&targetId=${VALID_ASSIGNMENT_ID}`),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
  });
});

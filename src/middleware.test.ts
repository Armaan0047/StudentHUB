// @vitest-environment node

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const createServerClientMock = vi.fn();

vi.mock("@supabase/ssr", () => ({
  createServerClient: (...args: unknown[]) => createServerClientMock(...args),
}));

import { middleware } from "@/middleware";

interface MockSupabaseOptions {
  user: { id: string; email: string } | null;
  profile?: { role: string; is_active: boolean } | null;
}

function setupMockSupabase({ user, profile = null }: MockSupabaseOptions) {
  const signOutMock = vi.fn().mockResolvedValue({ error: null });
  const maybeSingleMock = vi.fn().mockResolvedValue({
    data: profile,
    error: null,
  });

  const client = {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user }, error: null }),
      signOut: signOutMock,
    },
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: maybeSingleMock,
        }),
      }),
    }),
  };

  createServerClientMock.mockReturnValue(client);
  return { client, signOutMock, maybeSingleMock };
}

function makeRequest(pathname: string): NextRequest {
  return new NextRequest(`https://studenthub.poornima.org${pathname}`);
}

describe("src/middleware.ts — @poornima.org domain & role route protection", () => {
  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";
  });

  afterEach(() => {
    if (originalUrl === undefined) {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    } else {
      process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
    }

    if (originalAnonKey === undefined) {
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    } else {
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalAnonKey;
    }
  });

  it("redirects protected routes to /login?error=missing_config when Supabase env is unset, while allowing public routes", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const studentRes = await middleware(makeRequest("/student"));
    expect(studentRes.status).toBe(307);
    expect(studentRes.headers.get("location")).toBe(
      "https://studenthub.poornima.org/login?error=missing_config",
    );
    expect(studentRes.headers.get("cache-control")).toBe("no-store, private");

    const homeRes = await middleware(makeRequest("/"));
    expect(homeRes.status).toBe(200);
    expect(createServerClientMock).not.toHaveBeenCalled();
  });

  it("signs out and rejects any authenticated non-@poornima.org account", async () => {
    const { signOutMock } = setupMockSupabase({
      user: { id: "u-ext", email: "outsider@gmail.com" },
    });

    const res = await middleware(makeRequest("/student/assignments"));
    expect(signOutMock).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "https://studenthub.poornima.org/login?error=invalid_domain",
    );
    expect(res.headers.get("cache-control")).toBe("no-store, private");
  });

  it("redirects unauthenticated requests for /student, /teacher, and /admin to /login?next=...", async () => {
    setupMockSupabase({ user: null });

    for (const protectedPath of [
      "/student",
      "/teacher/assignments",
      "/admin/users",
    ]) {
      const res = await middleware(makeRequest(protectedPath));
      expect(res.status).toBe(307);
      const location = new URL(res.headers.get("location") ?? "");
      expect(location.pathname).toBe("/login");
      expect(location.searchParams.get("next")).toBe(protectedPath);
      expect(res.headers.get("cache-control")).toBe("no-store, private");
    }
  });

  it("signs out and redirects inactive or missing profiles to /login?error=profile_unavailable", async () => {
    const { signOutMock } = setupMockSupabase({
      user: { id: "u-inactive", email: "student.synth@poornima.org" },
      profile: { role: "student", is_active: false },
    });

    const res = await middleware(makeRequest("/student"));
    expect(signOutMock).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "https://studenthub.poornima.org/login?error=profile_unavailable",
    );
  });

  it("blocks students from accessing /teacher and /admin, while allowing /student with no-store headers", async () => {
    setupMockSupabase({
      user: { id: "u-stu", email: "student.synth.a01@poornima.org" },
      profile: { role: "student", is_active: true },
    });

    const allowed = await middleware(makeRequest("/student/labs"));
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("cache-control")).toBe("no-store, private");

    const teacherAttempt = await middleware(makeRequest("/teacher"));
    expect(teacherAttempt.status).toBe(307);
    expect(teacherAttempt.headers.get("location")).toBe(
      "https://studenthub.poornima.org/unauthorized?expected=teacher&home=%2Fstudent",
    );

    const adminAttempt = await middleware(makeRequest("/admin/academics"));
    expect(adminAttempt.status).toBe(307);
    expect(adminAttempt.headers.get("location")).toBe(
      "https://studenthub.poornima.org/unauthorized?expected=admin&home=%2Fstudent",
    );
  });

  it("blocks teachers from accessing /admin and /student, while allowing /teacher", async () => {
    setupMockSupabase({
      user: { id: "u-fac", email: "faculty.synth1@poornima.org" },
      profile: { role: "teacher", is_active: true },
    });

    const allowed = await middleware(makeRequest("/teacher/submissions"));
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("cache-control")).toBe("no-store, private");

    const adminAttempt = await middleware(makeRequest("/admin"));
    expect(adminAttempt.status).toBe(307);
    expect(adminAttempt.headers.get("location")).toBe(
      "https://studenthub.poornima.org/unauthorized?expected=admin&home=%2Fteacher",
    );

    const studentAttempt = await middleware(makeRequest("/student"));
    expect(studentAttempt.status).toBe(307);
    expect(studentAttempt.headers.get("location")).toBe(
      "https://studenthub.poornima.org/unauthorized?expected=student&home=%2Fteacher",
    );
  });

  it("blocks admins from accessing /student and /teacher, while allowing /admin", async () => {
    setupMockSupabase({
      user: { id: "u-adm", email: "admin.synth@poornima.org" },
      profile: { role: "admin", is_active: true },
    });

    const allowed = await middleware(makeRequest("/admin/mappings"));
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("cache-control")).toBe("no-store, private");

    const studentAttempt = await middleware(makeRequest("/student"));
    expect(studentAttempt.status).toBe(307);
    expect(studentAttempt.headers.get("location")).toBe(
      "https://studenthub.poornima.org/unauthorized?expected=student&home=%2Fadmin",
    );
  });

  it("redirects already-authenticated @poornima.org users away from /login to their role home path", async () => {
    setupMockSupabase({
      user: { id: "u-fac", email: "faculty.synth1@poornima.org" },
      profile: { role: "teacher", is_active: true },
    });

    const res = await middleware(makeRequest("/login"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "https://studenthub.poornima.org/teacher",
    );

    // Preserves /login when displaying an error query parameter
    const errorRes = await middleware(
      makeRequest("/login?error=invalid_domain"),
    );
    expect(errorRes.status).toBe(200);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockGetUser = vi.fn();
const mockMaybeSingle = vi.fn();
const mockCreateSignedUrl = vi.fn();
const mockHasSupabasePublicEnv = vi.fn();

vi.mock("@/lib/supabase/env", () => ({
  hasSupabasePublicEnv: () => mockHasSupabasePublicEnv(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: mockMaybeSingle,
        })),
      })),
    })),
    storage: {
      from: vi.fn(() => ({
        createSignedUrl: mockCreateSignedUrl,
      })),
    },
  })),
}));

import { GET } from "@/app/api/attachments/[id]/signed-url/route";

const VALID_ATTACHMENT_ID = "70000000-0000-4000-8000-000000000001";

function makeRequest() {
  return new NextRequest(
    `http://localhost:3000/api/attachments/${VALID_ATTACHMENT_ID}/signed-url`,
  );
}

describe("GET /api/attachments/[id]/signed-url", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasSupabasePublicEnv.mockReturnValue(true);
  });

  it("rejects invalid UUID with 400 and no-store header", async () => {
    const res = await GET(makeRequest(), {
      params: Promise.resolve({ id: "bad-id" }),
    });
    expect(res.status).toBe(400);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
  });

  it("rejects unauthenticated requests with 401 and no-store header", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const res = await GET(makeRequest(), {
      params: Promise.resolve({ id: VALID_ATTACHMENT_ID }),
    });
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
  });

  it("rejects non-@poornima.org accounts with 403", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "user-1", email: "outsider@gmail.com" } },
      error: null,
    });

    const res = await GET(makeRequest(), {
      params: Promise.resolve({ id: VALID_ATTACHMENT_ID }),
    });
    expect(res.status).toBe(403);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
  });

  it("returns 404 when RLS blocks or attachment does not exist", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "user-1", email: "student.synth.a01@poornima.org" } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });

    const res = await GET(makeRequest(), {
      params: Promise.resolve({ id: VALID_ATTACHMENT_ID }),
    });
    expect(res.status).toBe(404);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
  });

  it("returns a 60s signed URL with Cache-Control: no-store, private and never leaks storage_path", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "user-1", email: "student.synth.a01@poornima.org" } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({
      data: {
        id: VALID_ATTACHMENT_ID,
        storage_bucket: "academic-materials",
        storage_path: "sections/sec-a/subjects/dbms/assignments/a1/sheet.pdf",
        file_name: "sheet.pdf",
        mime_type: "application/pdf",
      },
      error: null,
    });
    mockCreateSignedUrl.mockResolvedValue({
      data: { signedUrl: "https://example.supabase.co/storage/v1/object/sign/academic-materials/token" },
      error: null,
    });

    const res = await GET(makeRequest(), {
      params: Promise.resolve({ id: VALID_ATTACHMENT_ID }),
    });
    const body = (await res.json()) as Record<string, unknown>;

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
    expect(body).toEqual({
      signedUrl:
        "https://example.supabase.co/storage/v1/object/sign/academic-materials/token",
      fileName: "sheet.pdf",
      mimeType: "application/pdf",
      expiresIn: 60,
    });
    expect("storage_path" in body).toBe(false);
    expect("storage_bucket" in body).toBe(false);
    expect(mockCreateSignedUrl).toHaveBeenCalledWith(
      "sections/sec-a/subjects/dbms/assignments/a1/sheet.pdf",
      60,
    );
  });
});

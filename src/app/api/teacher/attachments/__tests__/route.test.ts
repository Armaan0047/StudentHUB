// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockStorageUpload = vi.fn();
const mockStorageRemove = vi.fn();
const mockHasSupabasePublicEnv = vi.fn();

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
        upload: mockStorageUpload,
        remove: mockStorageRemove,
      })),
    },
  })),
}));

import { POST } from "@/app/api/teacher/attachments/route";
import { DELETE } from "@/app/api/teacher/attachments/[id]/route";

const TEACHER_ID = "30000000-0000-4000-8000-000000000001";
const SUBJECT_ID = "10000000-0000-4000-8000-000000000001";
const SECTION_ID = "20000000-0000-4000-8000-000000000001";
const ASSIGNMENT_ID = "50000000-0000-4000-8000-000000000001";
const ATTACHMENT_ID = "70000000-0000-4000-8000-000000000001";

function makeUploadRequest(formData: FormData) {
  return new NextRequest("http://localhost:3000/api/teacher/attachments", {
    method: "POST",
    body: formData,
  });
}

function makeDeleteRequest(id: string) {
  return new NextRequest(
    `http://localhost:3000/api/teacher/attachments/${id}`,
    { method: "DELETE" },
  );
}

describe("POST /api/teacher/attachments", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasSupabasePublicEnv.mockReturnValue(true);
  });

  it("rejects unauthenticated requests with 401 and Cache-Control: no-store, private", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const res = await POST(makeUploadRequest(new FormData()));
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
  });

  it("rejects student role with 403 and no-store header", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: TEACHER_ID, email: "student.a01@poornima.org" } },
      error: null,
    });
    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: TEACHER_ID, role: "student", is_active: true },
                error: null,
              }),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const res = await POST(makeUploadRequest(new FormData()));
    expect(res.status).toBe(403);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
  });

  it("rejects disallowed MIME types with 400 before touching storage", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: TEACHER_ID, email: "faculty.synth1@poornima.org" } },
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

    const fd = new FormData();
    fd.append("targetType", "assignment");
    fd.append("targetId", ASSIGNMENT_ID);
    fd.append(
      "file",
      new File(["hello"], "malware.sh", { type: "application/x-sh" }),
    );

    const res = await POST(makeUploadRequest(fd));
    expect(res.status).toBe(400);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
    expect(mockStorageUpload).not.toHaveBeenCalled();
  });

  it("rejects spoofed PDF files whose bytes do not match %PDF- header", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: TEACHER_ID, email: "faculty.synth1@poornima.org" } },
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
      if (table === "assignments") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: ASSIGNMENT_ID,
                  subject_id: SUBJECT_ID,
                  section_id: SECTION_ID,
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
                eq: vi.fn(() => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: "map-1" },
                    error: null,
                  }),
                })),
              })),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const fd = new FormData();
    fd.append("targetType", "assignment");
    fd.append("targetId", ASSIGNMENT_ID);
    fd.append(
      "file",
      new File(["<script>alert(1)</script>"], "fake.pdf", {
        type: "application/pdf",
      }),
    );

    const res = await POST(makeUploadRequest(fd));
    expect(res.status).toBe(400);
    expect(mockStorageUpload).not.toHaveBeenCalled();
  });

  it("uploads PDF to private bucket under RLS path, saves metadata, and omits storage_path", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: TEACHER_ID, email: "faculty.synth1@poornima.org" } },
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
      if (table === "assignments") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: ASSIGNMENT_ID,
                  subject_id: SUBJECT_ID,
                  section_id: SECTION_ID,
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
                eq: vi.fn(() => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: "map-1" },
                    error: null,
                  }),
                })),
              })),
            })),
          })),
        };
      }
      if (table === "attachments") {
        return {
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({
                data: {
                  id: ATTACHMENT_ID,
                  storage_bucket: "academic-materials",
                  storage_path: `sections/${SECTION_ID}/subjects/${SUBJECT_ID}/assignments/${ASSIGNMENT_ID}/uuid-notes.pdf`,
                  file_name: "notes.pdf",
                  mime_type: "application/pdf",
                  size_bytes: 12,
                  uploaded_by: TEACHER_ID,
                  assignment_id: ASSIGNMENT_ID,
                  lab_experiment_id: null,
                  section_id: SECTION_ID,
                  subject_id: SUBJECT_ID,
                  created_at: "2026-03-10T10:00:00Z",
                },
                error: null,
              }),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    mockStorageUpload.mockResolvedValue({ data: { path: "ok" }, error: null });

    const fd = new FormData();
    fd.append("targetType", "assignment");
    fd.append("targetId", ASSIGNMENT_ID);
    fd.append(
      "file",
      new File(["%PDF-1.4 ok!"], "notes.pdf", { type: "application/pdf" }),
    );

    const res = await POST(makeUploadRequest(fd));
    const body = (await res.json()) as {
      attachment?: Record<string, unknown>;
    };

    expect(res.status).toBe(201);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
    expect(mockStorageUpload).toHaveBeenCalledTimes(1);
    const uploadedPath = mockStorageUpload.mock.calls[0]?.[0] as string;
    expect(uploadedPath).toMatch(
      new RegExp(
        `^sections/${SECTION_ID}/subjects/${SUBJECT_ID}/assignments/${ASSIGNMENT_ID}/.+notes\\.pdf$`,
      ),
    );
    expect(body.attachment?.id).toBe(ATTACHMENT_ID);
    expect(body.attachment?.fileName).toBe("notes.pdf");
    expect("storage_path" in (body.attachment ?? {})).toBe(false);
  });

  it("cleans up uploaded storage object if DB metadata insert fails", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: TEACHER_ID, email: "faculty.synth1@poornima.org" } },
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
      if (table === "assignments") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: ASSIGNMENT_ID,
                  subject_id: SUBJECT_ID,
                  section_id: SECTION_ID,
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
                eq: vi.fn(() => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: "map-1" },
                    error: null,
                  }),
                })),
              })),
            })),
          })),
        };
      }
      if (table === "attachments") {
        return {
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({
                data: null,
                error: { message: "db error" },
              }),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    mockStorageUpload.mockResolvedValue({ data: { path: "ok" }, error: null });
    mockStorageRemove.mockResolvedValue({ data: [], error: null });

    const fd = new FormData();
    fd.append("targetType", "assignment");
    fd.append("targetId", ASSIGNMENT_ID);
    fd.append(
      "file",
      new File(["%PDF-1.4 ok!"], "notes.pdf", { type: "application/pdf" }),
    );

    const res = await POST(makeUploadRequest(fd));
    expect(res.status).toBe(500);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
    expect(mockStorageRemove).toHaveBeenCalledTimes(1);
  });
});

describe("DELETE /api/teacher/attachments/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasSupabasePublicEnv.mockReturnValue(true);
  });

  it("rejects invalid UUID with 400 and no-store header", async () => {
    const res = await DELETE(makeDeleteRequest("bad-id"), {
      params: Promise.resolve({ id: "bad-id" }),
    });
    expect(res.status).toBe(400);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
  });

  it("removes storage object and metadata row for authorized teacher", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: TEACHER_ID, email: "faculty.synth1@poornima.org" } },
      error: null,
    });

    const mockDeleteSingle = vi.fn().mockResolvedValue({
      data: {
        id: ATTACHMENT_ID,
        storage_bucket: "academic-materials",
        storage_path: `sections/${SECTION_ID}/subjects/${SUBJECT_ID}/assignments/${ASSIGNMENT_ID}/uuid-notes.pdf`,
      },
      error: null,
    });
    const mockDeleteEq = vi.fn(() => ({
      select: vi.fn(() => ({
        single: mockDeleteSingle,
      })),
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
      if (table === "attachments") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: ATTACHMENT_ID,
                  storage_bucket: "academic-materials",
                  storage_path: `sections/${SECTION_ID}/subjects/${SUBJECT_ID}/assignments/${ASSIGNMENT_ID}/uuid-notes.pdf`,
                  subject_id: SUBJECT_ID,
                  section_id: SECTION_ID,
                },
                error: null,
              }),
            })),
          })),
          delete: vi.fn(() => ({
            eq: mockDeleteEq,
          })),
        };
      }
      if (table === "teacher_subject_sections") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                eq: vi.fn(() => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: "map-1" },
                    error: null,
                  }),
                })),
              })),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    mockStorageRemove.mockResolvedValue({ data: [], error: null });

    const res = await DELETE(makeDeleteRequest(ATTACHMENT_ID), {
      params: Promise.resolve({ id: ATTACHMENT_ID }),
    });
    const body = (await res.json()) as { deletedId?: string };

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
    expect(body.deletedId).toBe(ATTACHMENT_ID);
    expect(mockDeleteEq).toHaveBeenCalledWith("id", ATTACHMENT_ID);
    expect(mockStorageRemove).toHaveBeenCalledTimes(1);
  });

  it("keeps storage object intact if DB metadata deletion fails", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: TEACHER_ID, email: "faculty.synth1@poornima.org" } },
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
      if (table === "attachments") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: ATTACHMENT_ID,
                  storage_bucket: "academic-materials",
                  storage_path: `sections/${SECTION_ID}/subjects/${SUBJECT_ID}/assignments/${ASSIGNMENT_ID}/uuid-notes.pdf`,
                  subject_id: SUBJECT_ID,
                  section_id: SECTION_ID,
                },
                error: null,
              }),
            })),
          })),
          delete: vi.fn(() => ({
            eq: vi.fn(() => ({
              select: vi.fn(() => ({
                single: vi.fn().mockResolvedValue({
                  data: null,
                  error: { message: "rls blocked" },
                }),
              })),
            })),
          })),
        };
      }
      if (table === "teacher_subject_sections") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                eq: vi.fn(() => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: "map-1" },
                    error: null,
                  }),
                })),
              })),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const res = await DELETE(makeDeleteRequest(ATTACHMENT_ID), {
      params: Promise.resolve({ id: ATTACHMENT_ID }),
    });
    expect(res.status).toBe(500);
    expect(mockStorageRemove).not.toHaveBeenCalled();
  });
});

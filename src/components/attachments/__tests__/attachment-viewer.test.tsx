import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AttachmentViewer } from "@/components/attachments/attachment-viewer";
import type { SafeAttachment } from "@/lib/queries/student-helpers";

const PDF_ATTACHMENT: SafeAttachment = {
  id: "70000000-0000-4000-8000-000000000001",
  fileName: "er-normalization-sheet.pdf",
  mimeType: "application/pdf",
  sizeBytes: 245760,
  createdAt: "2026-03-01T00:00:00Z",
  isImage: false,
  isPdf: true,
};

const IMAGE_ATTACHMENT: SafeAttachment = {
  id: "70000000-0000-4000-8000-000000000002",
  fileName: "whiteboard-notes.png",
  mimeType: "image/png",
  sizeBytes: 102400,
  createdAt: "2026-03-01T00:00:00Z",
  isImage: true,
  isPdf: false,
};

describe("AttachmentViewer", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("renders nothing when attachment is null", () => {
    const { container } = render(
      <AttachmentViewer attachment={null} onClose={vi.fn()} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("fetches a signed URL and renders an embedded PDF preview with Open/Download links", async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          signedUrl: "https://example.supabase.co/signed-pdf",
          fileName: "er-normalization-sheet.pdf",
          mimeType: "application/pdf",
          expiresIn: 60,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<AttachmentViewer attachment={PDF_ATTACHMENT} onClose={vi.fn()} />);

    expect(
      screen.getByText(/Preparing secure file preview/i),
    ).toBeInTheDocument();

    const iframe = await screen.findByTitle(
      /PDF preview of er-normalization-sheet\.pdf/i,
    );
    expect(iframe).toHaveAttribute(
      "src",
      "https://example.supabase.co/signed-pdf",
    );
    expect(screen.getByRole("link", { name: /Open in new tab/i })).toHaveAttribute(
      "href",
      "https://example.supabase.co/signed-pdf",
    );
    expect(screen.getByText(/Expires in 60s/i)).toBeInTheDocument();
  });

  it("renders an image element for photo attachments", async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          signedUrl: "https://example.supabase.co/signed-img",
          fileName: "whiteboard-notes.png",
          mimeType: "image/png",
          expiresIn: 60,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <AttachmentViewer attachment={IMAGE_ATTACHMENT} onClose={vi.fn()} />,
    );

    const img = await screen.findByAltText("whiteboard-notes.png");
    expect(img).toHaveAttribute("src", "https://example.supabase.co/signed-img");
  });

  it("shows an error state and supports retry when signed URL fetch fails", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Access denied" }), {
          status: 403,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            signedUrl: "https://example.supabase.co/signed-img-retry",
            fileName: "whiteboard-notes.png",
            mimeType: "image/png",
            expiresIn: 60,
          }),
          { status: 200 },
        ),
      );
    global.fetch = fetchMock;

    render(
      <AttachmentViewer attachment={IMAGE_ATTACHMENT} onClose={vi.fn()} />,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(/Access denied/i);

    await user.click(screen.getByRole("button", { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByAltText("whiteboard-notes.png")).toHaveAttribute(
        "src",
        "https://example.supabase.co/signed-img-retry",
      );
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

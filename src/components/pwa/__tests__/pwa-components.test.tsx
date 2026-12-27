import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OfflinePage from "@/app/offline/page";
import {
  INSTALL_DISMISS_STORAGE_KEY,
  InstallPrompt,
} from "@/components/pwa/install-prompt";
import { clearPwaCaches } from "@/components/pwa/pwa-register";

describe("PWA Install Prompt & Offline Fallback UI", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("shows subtle InstallPrompt on beforeinstallprompt and persists dismissal", async () => {
    const user = userEvent.setup();
    render(<InstallPrompt />);

    // Initially hidden until beforeinstallprompt fires
    expect(
      screen.queryByRole("region", { name: "Install StudentHub app" }),
    ).not.toBeInTheDocument();

    const promptMock = vi.fn().mockResolvedValue(undefined);
    const event = new Event("beforeinstallprompt") as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
    };
    event.prompt = promptMock;
    event.userChoice = Promise.resolve({ outcome: "dismissed", platform: "web" });

    act(() => {
      window.dispatchEvent(event);
    });

    expect(
      screen.getByRole("region", { name: "Install StudentHub app" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Not now" }));

    expect(
      screen.queryByRole("region", { name: "Install StudentHub app" }),
    ).not.toBeInTheDocument();
    expect(window.localStorage.getItem(INSTALL_DISMISS_STORAGE_KEY)).toBe("1");
  });

  it("triggers deferred install prompt when clicking Install App", async () => {
    const user = userEvent.setup();
    render(<InstallPrompt />);

    const promptMock = vi.fn().mockResolvedValue(undefined);
    const event = new Event("beforeinstallprompt") as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
    };
    event.prompt = promptMock;
    event.userChoice = Promise.resolve({ outcome: "accepted", platform: "web" });

    act(() => {
      window.dispatchEvent(event);
    });

    await user.click(screen.getByRole("button", { name: "Install App" }));
    expect(promptMock).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole("region", { name: "Install StudentHub app" }),
    ).not.toBeInTheDocument();
  });

  it("renders static OfflinePage with privacy assurance and Retry Connection action", () => {
    render(<OfflinePage />);

    expect(
      screen.getByRole("heading", { name: /currently offline/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/never cached offline/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /retry connection/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /return home/i })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("clears browser Cache Storage entries cleanly via clearPwaCaches()", async () => {
    const deleteMock = vi.fn().mockResolvedValue(true);
    const keysMock = vi.fn().mockResolvedValue(["studenthub-static-v1", "old"]);
    Object.defineProperty(window, "caches", {
      configurable: true,
      value: {
        keys: keysMock,
        delete: deleteMock,
      },
    });

    await clearPwaCaches();

    expect(keysMock).toHaveBeenCalledTimes(1);
    expect(deleteMock).toHaveBeenCalledWith("studenthub-static-v1");
    expect(deleteMock).toHaveBeenCalledWith("old");
  });
});

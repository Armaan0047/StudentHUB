import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LayoutDashboard } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessState,
} from "@/components/ui/state-feedback";
import { RoleShell } from "@/components/layout/role-shell";

vi.mock("next/navigation", () => ({
  usePathname: () => "/student",
}));

describe("PIET StudentHub UI primitives", () => {
  it("renders Button and handles clicks and loading state", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    const { rerender } = render(
      <Button variant="primary" onClick={onClick}>
        Submit Assignment
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Submit Assignment" });
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button variant="primary" isLoading loadingLabel="Saving...">
        Submit Assignment
      </Button>,
    );

    const loadingButton = screen.getByRole("button", { name: "Saving..." });
    expect(loadingButton).toBeDisabled();
    expect(loadingButton).toHaveAttribute("aria-busy", "true");
  });

  it("renders Card and Badge primitives", () => {
    render(
      <Card>
        <CardHeader>
          <Badge variant="accent">Section D — CS(R)</Badge>
          <CardTitle>Database Management System</CardTitle>
          <CardDescription>Semester 4 core theory and lab.</CardDescription>
        </CardHeader>
        <CardContent>4 credits</CardContent>
      </Card>,
    );

    expect(screen.getByText("Section D — CS(R)")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Database Management System" }),
    ).toBeInTheDocument();
    expect(screen.getByText("4 credits")).toBeInTheDocument();
  });

  it("renders Loading, Empty, Error, and Success state feedback primitives", () => {
    render(
      <div>
        <LoadingState title="Fetching labs" description="Please wait." />
        <EmptyState
          title="No assignments"
          description="Check back once faculty publish coursework."
        />
        <ErrorState
          title="Domain rejected"
          description="Use your @poornima.org account."
        />
        <SuccessState
          title="Saved"
          description="Your personal checklist was updated."
        />
      </div>,
    );

    expect(screen.getByText("Fetching labs")).toBeInTheDocument();
    expect(screen.getByText("No assignments")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Domain rejected");
    expect(screen.getByText("Saved")).toBeInTheDocument();
  });

  it("renders RoleShell with user identity, role badge, navigation, and sign-out form", () => {
    render(
      <RoleShell
        role="student"
        userName="Synthetic Student A01"
        userEmail="student.synth.a01@poornima.org"
        navItems={[
          {
            label: "Overview",
            href: "/student",
            icon: <LayoutDashboard className="h-4 w-4" />,
          },
        ]}
      >
        <div>Student Workspace Body</div>
      </RoleShell>,
    );

    expect(screen.getByText("Student")).toBeInTheDocument();
    expect(screen.getByText("Synthetic Student A01")).toBeInTheDocument();
    expect(
      screen.getByText("student.synth.a01@poornima.org"),
    ).toBeInTheDocument();
    expect(screen.getByText("Student Workspace Body")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sign out of StudentHub" }),
    ).toBeInTheDocument();

    // Stage 5 accessibility assertions: skip-to-content, main landmark, aria-current="page"
    const skipLink = screen.getByRole("link", {
      name: "Skip to main content",
    });
    expect(skipLink).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");

    const activeNavLinks = screen.getAllByRole("link", { name: "Overview" });
    expect(activeNavLinks.length).toBe(2);
    for (const navLink of activeNavLinks) {
      expect(navLink).toHaveAttribute("aria-current", "page");
      expect(navLink.className).toContain("min-h-11");
    }
  });
});

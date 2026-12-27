import {
  BookOpen,
  LayoutDashboard,
  Link2,
  Users,
} from "lucide-react";
import { RoleShell } from "@/components/layout/role-shell";
import { requireRoleContext } from "@/lib/auth/session";
import { getAdminShellSummary } from "@/lib/queries/admin";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile, email } = await requireRoleContext("admin");
  const summary = await getAdminShellSummary();

  const subtitleParts = [
    "Administration",
    summary.activeSemesterName
      ? `${summary.activeSemesterName}${summary.activeAcademicYear ? ` (${summary.activeAcademicYear})` : ""}`
      : null,
    "PIET Jaipur",
  ].filter(Boolean);

  return (
    <RoleShell
      role="admin"
      userName={profile.full_name}
      userEmail={email}
      subtitle={subtitleParts.join(" • ")}
      navItems={[
        {
          label: "Overview",
          href: "/admin",
          icon: <LayoutDashboard className="h-4 w-4" />,
        },
        {
          label: "Academics",
          href: "/admin/academics",
          icon: <BookOpen className="h-4 w-4" />,
        },
        {
          label: "Users",
          href: "/admin/users",
          icon: <Users className="h-4 w-4" />,
        },
        {
          label: "Mappings",
          href: "/admin/mappings",
          icon: <Link2 className="h-4 w-4" />,
        },
      ]}
    >
      {children}
    </RoleShell>
  );
}

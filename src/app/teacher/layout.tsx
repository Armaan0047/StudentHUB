import { LayoutDashboard } from "lucide-react";
import { RoleShell } from "@/components/layout/role-shell";
import { requireRoleContext } from "@/lib/auth/session";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile, email } = await requireRoleContext("teacher");

  return (
    <RoleShell
      role="teacher"
      userName={profile.full_name}
      userEmail={email}
      subtitle="Faculty Portal • PIET Jaipur"
      navItems={[
        {
          label: "Overview",
          href: "/teacher",
          icon: <LayoutDashboard className="h-4 w-4" />,
        },
      ]}
    >
      {children}
    </RoleShell>
  );
}

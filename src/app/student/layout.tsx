import { LayoutDashboard } from "lucide-react";
import { RoleShell } from "@/components/layout/role-shell";
import { requireRoleContext } from "@/lib/auth/session";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile, email } = await requireRoleContext("student");

  return (
    <RoleShell
      role="student"
      userName={profile.full_name}
      userEmail={email}
      subtitle="Student Portal • PIET Jaipur"
      navItems={[
        {
          label: "Overview",
          href: "/student",
          icon: <LayoutDashboard className="h-4 w-4" />,
        },
      ]}
    >
      {children}
    </RoleShell>
  );
}

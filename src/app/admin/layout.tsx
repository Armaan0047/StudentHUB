import { LayoutDashboard } from "lucide-react";
import { RoleShell } from "@/components/layout/role-shell";
import { requireRoleContext } from "@/lib/auth/session";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile, email } = await requireRoleContext("admin");

  return (
    <RoleShell
      role="admin"
      userName={profile.full_name}
      userEmail={email}
      subtitle="Administration • PIET Jaipur"
      navItems={[
        {
          label: "Overview",
          href: "/admin",
          icon: <LayoutDashboard className="h-4 w-4" />,
        },
      ]}
    >
      {children}
    </RoleShell>
  );
}

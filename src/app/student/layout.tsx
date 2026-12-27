import {
  Award,
  ClipboardList,
  FlaskConical,
  LayoutDashboard,
} from "lucide-react";
import { RoleShell } from "@/components/layout/role-shell";
import { requireRoleContext } from "@/lib/auth/session";
import { getStudentAcademicContext } from "@/lib/queries/student";

export const dynamic = "force-dynamic";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile, email } = await requireRoleContext("student");
  const { context } = await getStudentAcademicContext(profile);

  const subtitleParts = [
    context.section?.displayName,
    context.semester ? `Sem ${context.semester.semesterNumber}` : null,
    "PIET Jaipur",
  ].filter(Boolean);

  return (
    <RoleShell
      role="student"
      userName={profile.full_name}
      userEmail={email}
      subtitle={subtitleParts.join(" • ")}
      navItems={[
        {
          label: "Overview",
          href: "/student",
          icon: <LayoutDashboard className="h-4 w-4" />,
        },
        {
          label: "Assignments",
          href: "/student/assignments",
          icon: <ClipboardList className="h-4 w-4" />,
        },
        {
          label: "Labs",
          href: "/student/labs",
          icon: <FlaskConical className="h-4 w-4" />,
        },
        {
          label: "Submissions",
          href: "/student/submissions",
          icon: <Award className="h-4 w-4" />,
        },
      ]}
    >
      {children}
    </RoleShell>
  );
}

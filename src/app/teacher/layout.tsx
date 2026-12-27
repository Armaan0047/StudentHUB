import {
  CheckSquare,
  ClipboardList,
  FlaskConical,
  LayoutDashboard,
} from "lucide-react";
import { RoleShell } from "@/components/layout/role-shell";
import { requireRoleContext } from "@/lib/auth/session";
import { getTeacherAcademicContext } from "@/lib/queries/teacher";

export const dynamic = "force-dynamic";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile, email } = await requireRoleContext("teacher");
  const { context } = await getTeacherAcademicContext(profile);

  const subjectCount = context.subjectGroups.length;
  const sectionCount = context.sections.length;
  const subtitleParts = [
    "Faculty Portal",
    subjectCount > 0
      ? `${subjectCount} ${subjectCount === 1 ? "Subject" : "Subjects"}`
      : null,
    sectionCount > 0
      ? `${sectionCount} ${sectionCount === 1 ? "Section" : "Sections"}`
      : null,
    "PIET Jaipur",
  ].filter(Boolean);

  return (
    <RoleShell
      role="teacher"
      userName={profile.full_name}
      userEmail={email}
      subtitle={subtitleParts.join(" • ")}
      navItems={[
        {
          label: "Overview",
          href: "/teacher",
          icon: <LayoutDashboard className="h-4 w-4" />,
        },
        {
          label: "Assignments",
          href: "/teacher/assignments",
          icon: <ClipboardList className="h-4 w-4" />,
        },
        {
          label: "Labs",
          href: "/teacher/labs",
          icon: <FlaskConical className="h-4 w-4" />,
        },
        {
          label: "Submissions",
          href: "/teacher/submissions",
          icon: <CheckSquare className="h-4 w-4" />,
        },
      ]}
    >
      {children}
    </RoleShell>
  );
}

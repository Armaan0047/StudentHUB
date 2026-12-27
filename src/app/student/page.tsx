import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/state-feedback";
import { requireRoleContext } from "@/lib/auth/session";

export default async function StudentOverviewPage() {
  const { profile } = await requireRoleContext("student");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Welcome, {profile.full_name}
          </h1>
          <p className="text-sm text-muted">
            {profile.roll_number
              ? `Roll Number: ${profile.roll_number} • ${profile.department}`
              : profile.department}
          </p>
        </div>
        <Badge variant="default">Stage 1 Shell Active</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Assignments &amp; Lab Feed</CardTitle>
            <CardDescription>
              Section-scoped assignments, lab experiments, and private PDF/photo
              materials will appear here in Stage 2.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState
              title="No active coursework loaded yet"
              description="Your section feed and personal completion checklist are scheduled for Stage 2 on top of the verified RLS schema."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Faculty-Verified Submissions</CardTitle>
            <CardDescription>
              Official submission verification status, marks, and faculty
              remarks are read-only for students.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState
              title="No verified submissions yet"
              description="Once faculty verify your assignments or lab files, your official status and marks will be displayed here."
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

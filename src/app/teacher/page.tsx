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

export default async function TeacherOverviewPage() {
  const { profile } = await requireRoleContext("teacher");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Faculty Workspace — {profile.full_name}
          </h1>
          <p className="text-sm text-muted">{profile.department}</p>
        </div>
        <Badge variant="accent">Stage 1 Shell Active</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Assigned Subjects &amp; Sections</CardTitle>
            <CardDescription>
              You can publish assignments, lab experiments, and private
              attachments strictly for your mapped subject-section pairs.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState
              title="Course authoring opens in Stage 3"
              description="RLS policies for teacher_subject_sections are already active. Publishing and attachment upload workflows arrive in Stage 3."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Submission Verification Queue</CardTitle>
            <CardDescription>
              Verify student work, enter marks, and record faculty remarks for
              your sections.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState
              title="Verification roster opens in Stage 3"
              description="Faculty grading and submission verification tables are provisioned in Supabase and ready for Stage 3 workflows."
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

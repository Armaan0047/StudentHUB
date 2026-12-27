import { SubmissionsBoard } from "@/components/student/submissions-board";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState } from "@/components/ui/state-feedback";
import { requireRoleContext } from "@/lib/auth/session";
import { getStudentPortalDataset } from "@/lib/queries/student";

export default async function StudentSubmissionsPage() {
  const { profile } = await requireRoleContext("student");
  const { context, submissions, error } =
    await getStudentPortalDataset(profile);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Faculty-Verified Submissions
          </h1>
          <p className="text-sm text-muted">
            Consolidated read-only record of official verification status,
            marks, and faculty remarks across assignments and lab experiments.
          </p>
        </div>
        {context.section ? (
          <Badge variant="default">{context.section.displayName}</Badge>
        ) : null}
      </div>

      {error ? (
        <ErrorState
          title="Could not load submission records"
          description={error}
        />
      ) : !context.section ? (
        <EmptyState
          title="Section assignment pending"
          description="Your verified submission records will appear here once you are assigned to your B.Tech 2nd-year section."
        />
      ) : (
        <SubmissionsBoard
          submissions={submissions}
          subjects={context.subjects}
        />
      )}
    </div>
  );
}

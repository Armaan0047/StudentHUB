import { AssignmentsBoard } from "@/components/student/assignments-board";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState } from "@/components/ui/state-feedback";
import { requireRoleContext } from "@/lib/auth/session";
import { getStudentAssignments } from "@/lib/queries/student";

export default async function StudentAssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string }>;
}) {
  const [{ profile }, resolvedSearchParams] = await Promise.all([
    requireRoleContext("student"),
    searchParams,
  ]);

  const { context, assignments, error } = await getStudentAssignments(profile);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Assignments
          </h1>
          <p className="text-sm text-muted">
            Subject-wise published assignments, private PDF/photo sheets,
            personal checklist, and faculty verification.
          </p>
        </div>
        {context.section ? (
          <Badge variant="default">{context.section.displayName}</Badge>
        ) : null}
      </div>

      {error ? (
        <ErrorState
          title="Could not load assignments"
          description={error}
        />
      ) : !context.section ? (
        <EmptyState
          title="Section assignment pending"
          description="Assignments are scoped to your assigned B.Tech 2nd-year section. Once your section is set by the PIET CSE department, your coursework will appear here."
        />
      ) : (
        <AssignmentsBoard
          assignments={assignments}
          subjects={context.subjects}
          initialSubjectId={resolvedSearchParams.subject ?? "all"}
        />
      )}
    </div>
  );
}

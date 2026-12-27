import { LabsBoard } from "@/components/student/labs-board";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState } from "@/components/ui/state-feedback";
import { requireRoleContext } from "@/lib/auth/session";
import { getStudentLabExperiments } from "@/lib/queries/student";

export default async function StudentLabsPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string }>;
}) {
  const [{ profile }, resolvedSearchParams] = await Promise.all([
    requireRoleContext("student"),
    searchParams,
  ]);

  const { context, labs, error } = await getStudentLabExperiments(profile);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Laboratory Manuals &amp; Experiments
          </h1>
          <p className="text-sm text-muted">
            Experiment-wise aims, lab file instructions, private PDF/photo
            manuals, and faculty verification status.
          </p>
        </div>
        {context.section ? (
          <Badge variant="accent">{context.section.displayName}</Badge>
        ) : null}
      </div>

      {error ? (
        <ErrorState
          title="Could not load lab experiments"
          description={error}
        />
      ) : !context.section ? (
        <EmptyState
          title="Section assignment pending"
          description="Lab manuals and experiments are scoped to your assigned section. Please contact your PIET CSE Academic Coordinator to activate your section."
        />
      ) : (
        <LabsBoard
          labs={labs}
          subjects={context.subjects}
          initialSubjectId={resolvedSearchParams.subject ?? "all"}
        />
      )}
    </div>
  );
}

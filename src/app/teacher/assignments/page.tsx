import { AssignmentsManager } from "@/components/teacher/assignments-manager";
import { ErrorState } from "@/components/ui/state-feedback";
import { requireRoleContext } from "@/lib/auth/session";
import { getTeacherPortalDataset } from "@/lib/queries/teacher";

export const dynamic = "force-dynamic";

export default async function TeacherAssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; section?: string; new?: string }>;
}) {
  const [{ profile }, params] = await Promise.all([
    requireRoleContext("teacher"),
    searchParams,
  ]);
  const dataset = await getTeacherPortalDataset(profile);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Assignments Manager
        </h1>
        <p className="mt-1 text-sm text-muted">
          Create, publish, and attach private PDFs or reference photos across
          your assigned PIET sections.
        </p>
      </div>

      {dataset.error ? (
        <ErrorState
          title="Could not load assignments"
          description={dataset.error}
        />
      ) : (
        <AssignmentsManager
          subjectGroups={dataset.context.subjectGroups}
          initialAssignments={dataset.assignments}
          initialSubjectFilter={params.subject ?? "all"}
          initialSectionFilter={params.section ?? "all"}
          initialOpenCreate={params.new === "1"}
        />
      )}
    </div>
  );
}

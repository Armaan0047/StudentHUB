import { LabsManager } from "@/components/teacher/labs-manager";
import { ErrorState } from "@/components/ui/state-feedback";
import { requireRoleContext } from "@/lib/auth/session";
import { getTeacherPortalDataset } from "@/lib/queries/teacher";

export const dynamic = "force-dynamic";

export default async function TeacherLabsPage({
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
          Laboratory Manuals &amp; Experiments
        </h1>
        <p className="mt-1 text-sm text-muted">
          Publish numbered lab experiments, aims, instructions, and private lab
          manual PDFs for your assigned sections.
        </p>
      </div>

      {dataset.error ? (
        <ErrorState
          title="Could not load lab experiments"
          description={dataset.error}
        />
      ) : (
        <LabsManager
          subjectGroups={dataset.context.subjectGroups}
          initialLabs={dataset.labs}
          initialSubjectFilter={params.subject ?? "all"}
          initialSectionFilter={params.section ?? "all"}
          initialOpenCreate={params.new === "1"}
        />
      )}
    </div>
  );
}

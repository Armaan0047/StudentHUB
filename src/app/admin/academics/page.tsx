import {
  AcademicsManager,
  type AcademicsTab,
} from "@/components/admin/academics-manager";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/ui/state-feedback";
import { requireRoleContext } from "@/lib/auth/session";
import { getAdminPortalDataset } from "@/lib/queries/admin";

export const dynamic = "force-dynamic";

function resolveInitialTab(tab?: string): AcademicsTab {
  if (tab === "sections" || tab === "subjects" || tab === "semesters") {
    return tab;
  }
  return "semesters";
}

export default async function AdminAcademicsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireRoleContext("admin");
  const params = await searchParams;
  const dataset = await getAdminPortalDataset();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Academic Structure
          </h1>
          <p className="text-sm text-muted">
            Configure semesters, sections (including B.Tech 2nd Year A–D and
            future years), and theory/lab subjects.
          </p>
        </div>
        {dataset.kpis.activeSemester ? (
          <Badge variant="success">
            Active: {dataset.kpis.activeSemester.name}
          </Badge>
        ) : null}
      </div>

      {dataset.error ? (
        <ErrorState
          title="Unable to load academic structure"
          description={dataset.error}
        />
      ) : (
        <AcademicsManager
          semesters={dataset.semesters}
          sections={dataset.sections}
          subjects={dataset.subjects}
          initialTab={resolveInitialTab(params.tab)}
        />
      )}
    </div>
  );
}

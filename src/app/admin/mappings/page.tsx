import { MappingsManager } from "@/components/admin/mappings-manager";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/ui/state-feedback";
import { requireRoleContext } from "@/lib/auth/session";
import { getAdminPortalDataset } from "@/lib/queries/admin";

export const dynamic = "force-dynamic";

export default async function AdminMappingsPage() {
  await requireRoleContext("admin");
  const dataset = await getAdminPortalDataset();
  const teachers = dataset.users.filter((u) => u.role === "teacher");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Teacher-Subject-Section Mappings
          </h1>
          <p className="text-sm text-muted">
            Assign faculty members to subjects across one or multiple sections
            and track unmapped coverage gaps.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">
            {dataset.kpis.totalMappings} Active Mappings
          </Badge>
          {dataset.kpis.unmappedSubjectSectionsCount > 0 ? (
            <Badge variant="warning">
              {dataset.kpis.unmappedSubjectSectionsCount} Unmapped
            </Badge>
          ) : (
            <Badge variant="success">Full Coverage</Badge>
          )}
        </div>
      </div>

      {dataset.error ? (
        <ErrorState
          title="Unable to load faculty mappings"
          description={dataset.error}
        />
      ) : (
        <MappingsManager
          semesters={dataset.semesters}
          sections={dataset.sections}
          subjects={dataset.subjects}
          teachers={teachers}
          mappings={dataset.mappings}
        />
      )}
    </div>
  );
}

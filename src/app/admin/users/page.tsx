import { UsersDirectory } from "@/components/admin/users-directory";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/ui/state-feedback";
import { requireRoleContext } from "@/lib/auth/session";
import { getAdminPortalDataset } from "@/lib/queries/admin";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const { userId } = await requireRoleContext("admin");
  const dataset = await getAdminPortalDataset();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            User Directory &amp; Role Provisioning
          </h1>
          <p className="text-sm text-muted">
            Manage @poornima.org accounts, assign roles and class sections, and
            bulk-onboard student rosters.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">
            {dataset.kpis.activeStudents} Students
          </Badge>
          <Badge variant="accent">{dataset.kpis.activeTeachers} Faculty</Badge>
          <Badge variant="success">{dataset.kpis.activeAdmins} Admins</Badge>
        </div>
      </div>

      {dataset.error ? (
        <ErrorState
          title="Unable to load user directory"
          description={dataset.error}
        />
      ) : (
        <UsersDirectory
          users={dataset.users}
          sections={dataset.sections}
          currentAdminId={userId}
        />
      )}
    </div>
  );
}

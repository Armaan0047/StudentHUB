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

export default async function AdminOverviewPage() {
  const { profile } = await requireRoleContext("admin");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Administration — {profile.full_name}
          </h1>
          <p className="text-sm text-muted">
            PIET Jaipur • Semesters, Sections (A–D), Roles &amp; Faculty Mapping
          </p>
        </div>
        <Badge variant="success">Stage 1 Shell Active</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Academic Structure</CardTitle>
            <CardDescription>
              Configurable semesters, B.Tech 2nd Year sections (A–C CS, D
              CS(R)), and theory/lab subjects.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState
              title="Admin management UI arrives in Stage 4"
              description="Database migrations, RLS policies, and synthetic seed data for all 4 sections are active and ready."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>User Roles &amp; Faculty Assignments</CardTitle>
            <CardDescription>
              Only administrators or server-side service-role operations can
              assign teacher/admin roles or map faculty to sections.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState
              title="Role provisioning panel arrives in Stage 4"
              description="Self-service role escalation is blocked at both the RLS and PostgreSQL trigger layers."
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

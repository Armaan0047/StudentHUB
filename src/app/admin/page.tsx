import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Layers,
  Link2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/state-feedback";
import { requireRoleContext } from "@/lib/auth/session";
import { getAdminPortalDataset } from "@/lib/queries/admin";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const { profile } = await requireRoleContext("admin");
  const dataset = await getAdminPortalDataset();
  const { kpis, analytics, sections, unmappedSubjectSections, error } = dataset;

  const activeSemesterSections = kpis.activeSemester
    ? sections.filter((s) => s.semesterId === kpis.activeSemester?.id)
    : sections.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-card)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">Admin Portal</Badge>
              {kpis.activeSemester ? (
                <Badge variant="default">
                  {kpis.activeSemester.name} • {kpis.activeSemester.academicYear}
                </Badge>
              ) : (
                <Badge variant="warning">No Active Semester</Badge>
              )}
            </div>
            <h1 className="mt-2 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Administration — {profile.full_name}
            </h1>
            <p className="mt-1 text-sm text-muted">
              PIET Jaipur • Institutional Academic Structure, RBAC Directory
              &amp; Faculty Mappings
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/admin/academics"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-navy bg-navy px-4 text-xs font-semibold text-white transition-colors hover:bg-navy-hover"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Manage Academics
            </Link>
            <Link
              href="/admin/users"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              User Directory
            </Link>
            <Link
              href="/admin/mappings"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-terracotta bg-terracotta px-4 text-xs font-semibold text-white transition-colors hover:bg-terracotta-hover"
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              Faculty Mappings
            </Link>
          </div>
        </div>
      </div>

      {error ? (
        <ErrorState
          title="Could not load administration overview"
          description={error}
        />
      ) : null}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Active Sections
            </p>
            <p className="mt-2 font-serif text-2xl font-bold text-ink">
              {kpis.activeSemesterSections}
            </p>
            <p className="mt-1 text-xs text-muted">
              {kpis.totalSections} total across {kpis.totalSemesters} semesters
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Active Subjects
            </p>
            <p className="mt-2 font-serif text-2xl font-bold text-ink">
              {kpis.activeSemesterSubjects}
            </p>
            <p className="mt-1 text-xs text-muted">
              {kpis.totalSubjects} configured institution-wide
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Active Accounts
            </p>
            <p className="mt-2 font-serif text-2xl font-bold text-ink">
              {kpis.activeStudents + kpis.activeTeachers + kpis.activeAdmins}
            </p>
            <p className="mt-1 text-xs text-muted">
              {kpis.activeStudents} students • {kpis.activeTeachers} faculty •{" "}
              {kpis.activeAdmins} admins
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Unmapped Pairs
            </p>
            <p
              className={`mt-2 font-serif text-2xl font-bold ${
                kpis.unmappedSubjectSectionsCount > 0
                  ? "text-warning"
                  : "text-success"
              }`}
            >
              {kpis.unmappedSubjectSectionsCount}
            </p>
            <p className="mt-1 text-xs text-muted">
              {kpis.totalMappings} active faculty mappings
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Institutional Completion & Verification Analytics */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-navy" aria-hidden="true" />
              Coursework &amp; Verification Analytics
            </CardTitle>
            <CardDescription>
              Active-semester verification rate across{" "}
              {analytics.publishedAssignmentsCount} published assignments and{" "}
              {analytics.publishedLabsCount} lab experiments.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                analytics.overallVerificationRate >= 75
                  ? "success"
                  : analytics.overallVerificationRate >= 40
                    ? "info"
                    : "outline"
              }
            >
              {analytics.overallVerificationRate}% Verified (
              {analytics.totalVerifiedSubmissions}/
              {analytics.totalExpectedSubmissions})
            </Badge>
            <Badge variant="outline">
              {analytics.totalPendingSubmissions} Pending Review
            </Badge>
            {analytics.overdueCourseworkCount > 0 ? (
              <Badge variant="danger">
                {analytics.overdueCourseworkCount} Overdue
              </Badge>
            ) : null}
            {analytics.dueSoonCourseworkCount > 0 ? (
              <Badge variant="warning">
                <Clock className="mr-1 h-3 w-3" aria-hidden="true" />
                {analytics.dueSoonCourseworkCount} Due Soon
              </Badge>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>
          {analytics.sectionBreakdown.length === 0 ? (
            <p className="text-xs text-muted">
              Configure sections and publish coursework to view section-wise
              verification analytics.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {analytics.sectionBreakdown.map((sec) => (
                <div
                  key={sec.sectionId}
                  className="rounded-xl border border-border bg-canvas p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-ink">
                      {sec.sectionDisplayName}
                    </span>
                    <span className="text-xs font-bold text-navy">
                      {sec.verificationRate}%
                    </span>
                  </div>
                  <div
                    className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-subtle"
                    role="progressbar"
                    aria-valuenow={sec.verificationRate}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${sec.sectionDisplayName} institutional verification rate`}
                  >
                    <div
                      className="h-full rounded-full bg-navy transition-all"
                      style={{ width: `${sec.verificationRate}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-muted">
                    {sec.verifiedCount}/{sec.expectedCount} verified •{" "}
                    {sec.pendingCount} pending ({sec.publishedCourseworkCount}{" "}
                    published)
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main Content Split */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Configured Sections Breakdown */}
        <Card className="xl:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-navy" aria-hidden="true" />
                Configured Sections
              </CardTitle>
              <CardDescription>
                {kpis.activeSemester
                  ? `Active enrollment across ${kpis.activeSemester.name} sections.`
                  : "Configured institutional sections and student counts."}
              </CardDescription>
            </div>
            <Link
              href="/admin/academics?tab=sections"
              className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline"
            >
              Manage
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent>
            {activeSemesterSections.length === 0 ? (
              <EmptyState
                title="No sections configured for the active semester"
                description="Add sections under Academics to begin assigning students and mapping faculty."
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {activeSemesterSections.map((sec) => (
                  <div
                    key={sec.id}
                    className="rounded-xl border border-border bg-surface-subtle/50 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">
                        {sec.displayName}
                      </span>
                      <Badge variant={sec.isActive ? "success" : "outline"}>
                        {sec.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Code {sec.code} • Branch {sec.branch}
                    </p>
                    <p className="mt-3 text-sm font-semibold text-navy">
                      {sec.studentCount}{" "}
                      {sec.studentCount === 1
                        ? "active student"
                        : "active students"}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {kpis.unassignedStudents > 0 ? (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning-soft/50 px-4 py-3 text-xs">
                <span className="font-medium text-ink">
                  {kpis.unassignedStudents} active{" "}
                  {kpis.unassignedStudents === 1 ? "student has" : "students have"}{" "}
                  not been assigned to a section yet.
                </span>
                <Link
                  href="/admin/users"
                  className="shrink-0 font-semibold text-navy hover:underline"
                >
                  Assign now →
                </Link>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Unmapped Subject-Section Alerts & Quick Modules */}
        <div className="space-y-5 xl:col-span-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  {unmappedSubjectSections.length > 0 ? (
                    <AlertTriangle
                      className="h-4 w-4 text-warning"
                      aria-hidden="true"
                    />
                  ) : (
                    <CheckCircle2
                      className="h-4 w-4 text-success"
                      aria-hidden="true"
                    />
                  )}
                  Faculty Mapping Coverage
                </CardTitle>
                <CardDescription>
                  Subject-section pairs in the active semester awaiting a
                  teacher mapping.
                </CardDescription>
              </div>
              <Link
                href="/admin/mappings"
                className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline"
              >
                Open
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardHeader>
            <CardContent>
              {unmappedSubjectSections.length === 0 ? (
                <div className="rounded-xl border border-success/25 bg-success-soft/50 p-4 text-xs text-ink">
                  All active subject-section combinations have at least one
                  faculty member assigned.
                </div>
              ) : (
                <ul className="space-y-2">
                  {unmappedSubjectSections.slice(0, 5).map((pair) => (
                    <li
                      key={`${pair.subjectId}:${pair.sectionId}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle/50 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">
                          {pair.subjectCode} — {pair.subjectName}
                        </p>
                        <p className="text-muted">{pair.sectionDisplayName}</p>
                      </div>
                      <Badge variant="warning">Unmapped</Badge>
                    </li>
                  ))}
                  {unmappedSubjectSections.length > 5 ? (
                    <li className="pt-1 text-xs text-muted">
                      + {unmappedSubjectSections.length - 5} more unmapped pairs{" "}
                      <Link
                        href="/admin/mappings"
                        className="font-semibold text-navy hover:underline"
                      >
                        View all →
                      </Link>
                    </li>
                  ) : null}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck
                  className="h-4 w-4 text-success"
                  aria-hidden="true"
                />
                Governance &amp; Security Invariants
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-muted">
              <p>
                • Exclusively <strong className="text-ink">@poornima.org</strong>{" "}
                institutional accounts are permitted across auth, middleware,
                and PostgreSQL triggers.
              </p>
              <p>
                • All Admin Portal mutations run through RLS-enforced server
                actions with anti-self-lockout protection for your account.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckSquare,
  ClipboardList,
  Clock,
  FlaskConical,
  Plus,
  Users,
} from "lucide-react";
import { SubjectTypeBadge } from "@/components/student/status-badges";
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
import {
  categorizeDeadline,
  computeTeacherAnalytics,
  getTeacherPortalDataset,
} from "@/lib/queries/teacher";

export const dynamic = "force-dynamic";

export default async function TeacherOverviewPage() {
  const { profile } = await requireRoleContext("teacher");
  const dataset = await getTeacherPortalDataset(profile);
  const { context, assignments, labs, stats, sectionStudentCounts, error } =
    dataset;

  const activeSemester =
    context.semesters.find((s) => s.isActive) ?? context.semesters[0] ?? null;

  const analytics = computeTeacherAnalytics({ assignments, labs });

  const verificationQueue = [
    ...assignments
      .filter((a) => a.isPublished)
      .map((a) => ({
        id: a.id,
        targetType: "assignment" as const,
        title: a.title,
        subjectCode: a.subjectCode,
        sectionName: a.sectionName,
        dueAt: a.dueAt,
        verifiedCount: a.counts.verifiedCount,
        totalStudents: a.counts.totalStudents,
        unverifiedCount: a.counts.unverifiedCount,
        href: `/teacher/submissions?type=assignment&id=${encodeURIComponent(a.id)}`,
      })),
    ...labs
      .filter((l) => l.isPublished)
      .map((l) => ({
        id: l.id,
        targetType: "lab_experiment" as const,
        title: `Exp ${l.experimentNumber}: ${l.title}`,
        subjectCode: l.subjectCode,
        sectionName: l.sectionName,
        dueAt: l.dueAt,
        verifiedCount: l.counts.verifiedCount,
        totalStudents: l.counts.totalStudents,
        unverifiedCount: l.counts.unverifiedCount,
        href: `/teacher/submissions?type=lab_experiment&id=${encodeURIComponent(l.id)}`,
      })),
  ]
    .sort((a, b) => b.unverifiedCount - a.unverifiedCount)
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-card)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="accent">Faculty Portal</Badge>
              {activeSemester ? (
                <Badge variant="default">
                  {activeSemester.name} • {activeSemester.academicYear}
                </Badge>
              ) : null}
            </div>
            <h1 className="mt-2 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Welcome, {profile.full_name}
            </h1>
            <p className="mt-1 text-sm text-muted">{profile.department}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/teacher/assignments?new=1"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-navy bg-navy px-4 text-xs font-semibold text-white transition-colors hover:bg-navy-hover"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Assignment
            </Link>
            <Link
              href="/teacher/labs?new=1"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle"
            >
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
              New Lab Experiment
            </Link>
            <Link
              href="/teacher/submissions"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-terracotta bg-terracotta px-4 text-xs font-semibold text-white transition-colors hover:bg-terracotta-hover"
            >
              <CheckSquare className="h-4 w-4" aria-hidden="true" />
              Verify Submissions
            </Link>
          </div>
        </div>
      </div>

      {error ? (
        <ErrorState
          title="Could not load faculty workspace"
          description={error}
        />
      ) : null}

      {/* Quick Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between text-xs font-medium text-muted">
              <span>Assigned Mappings</span>
              <BookOpen className="h-4 w-4 text-navy" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-ink">
              {stats.assignedPairsCount}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {stats.assignedSubjectsCount} subjects •{" "}
              {stats.assignedSectionsCount} sections
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between text-xs font-medium text-muted">
              <span>Published Assignments</span>
              <ClipboardList className="h-4 w-4 text-navy" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-ink">
              {stats.publishedAssignments}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {stats.draftAssignments} in draft
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between text-xs font-medium text-muted">
              <span>Published Lab Exp.</span>
              <FlaskConical
                className="h-4 w-4 text-terracotta"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 text-2xl font-semibold text-ink">
              {stats.publishedLabs}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {stats.draftLabs} in draft
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between text-xs font-medium text-muted">
              <span>Pending Verifications</span>
              <Users className="h-4 w-4 text-warning" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-ink">
              {stats.pendingVerificationCount}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {stats.verifiedSubmissionsCount} verified •{" "}
              {stats.totalStudentsAcrossSections} students
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Completion & Verification Analytics */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-navy" aria-hidden="true" />
              Completion &amp; Verification Analytics
            </CardTitle>
            <CardDescription>
              Section-wise verification progress and deadline status across your
              published coursework.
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
              {analytics.overallVerificationRate}% Verified Overall
            </Badge>
            {analytics.overdueCount > 0 ? (
              <Badge variant="danger">
                {analytics.overdueCount} Overdue w/ Pending
              </Badge>
            ) : null}
            {analytics.dueSoonCount > 0 ? (
              <Badge variant="warning">
                <Clock className="mr-1 h-3 w-3" aria-hidden="true" />
                {analytics.dueSoonCount} Due Soon
              </Badge>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>
          {analytics.sectionBreakdown.length === 0 ? (
            <p className="text-xs text-muted">
              Publish assignments or lab experiments to track section-wise
              verification rates and deadline health here.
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
                      {sec.sectionName}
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
                    aria-label={`${sec.sectionName} verification rate`}
                  >
                    <div
                      className="h-full rounded-full bg-navy transition-all"
                      style={{ width: `${sec.verificationRate}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-muted">
                    {sec.verifiedCount}/{sec.expectedCount} verified •{" "}
                    {sec.pendingCount} pending ({sec.publishedItems}{" "}
                    {sec.publishedItems === 1 ? "item" : "items"})
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Assigned Subjects & Sections Matrix + Verification Queue */}
      <div className="grid gap-5 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHeader>
            <CardTitle>Assigned Subjects &amp; Sections Matrix</CardTitle>
            <CardDescription>
              Coursework publishing, private uploads, and grading are strictly
              scoped to your mapped PIET subject-section pairs.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {context.subjectGroups.length === 0 ? (
              <EmptyState
                title="No subject-section mappings found"
                description="Ask your PIET department administrator to assign your subjects and sections in teacher_subject_sections."
              />
            ) : (
              <div className="space-y-3">
                {context.subjectGroups.map((group) => (
                  <div
                    key={group.subject.id}
                    className="rounded-xl border border-border bg-canvas p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="default">{group.subject.code}</Badge>
                          <SubjectTypeBadge type={group.subject.subjectType} />
                          {group.semester ? (
                            <span className="text-xs text-muted">
                              Sem {group.semester.semesterNumber}
                            </span>
                          ) : null}
                        </div>
                        <h3 className="mt-1.5 text-sm font-semibold text-ink">
                          {group.subject.name}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2 text-xs">
                        <Link
                          href={`/teacher/assignments?subject=${encodeURIComponent(group.subject.id)}`}
                          className="font-semibold text-navy hover:underline"
                        >
                          Assignments
                        </Link>
                        {group.subject.subjectType !== "theory" ? (
                          <>
                            <span className="text-border">•</span>
                            <Link
                              href={`/teacher/labs?subject=${encodeURIComponent(group.subject.id)}`}
                              className="font-semibold text-navy hover:underline"
                            >
                              Labs
                            </Link>
                          </>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {group.sections.map((section) => (
                        <Link
                          key={section.id}
                          href={`/teacher/assignments?subject=${encodeURIComponent(group.subject.id)}&section=${encodeURIComponent(section.id)}`}
                          className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-navy/40 hover:bg-navy-soft/50"
                        >
                          <span className="font-semibold">
                            {section.displayName}
                          </span>
                          <span className="text-muted">
                            ({sectionStudentCounts[section.id] ?? 0} students)
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Verification Queue</CardTitle>
              <CardDescription>
                Published coursework with pending student verifications.
              </CardDescription>
            </div>
            <Link
              href="/teacher/submissions"
              className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline"
            >
              Open All
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent>
            {verificationQueue.length === 0 ? (
              <EmptyState
                title="No published coursework to verify yet"
                description="Publish an assignment or lab experiment to begin verifying student submissions."
              />
            ) : (
              <ul className="space-y-2.5">
                {verificationQueue.map((item) => {
                  const deadline = categorizeDeadline(item.dueAt);
                  return (
                    <li key={`${item.targetType}-${item.id}`}>
                      <Link
                        href={item.href}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-canvas px-3.5 py-3 transition-colors hover:border-navy/40 hover:bg-surface"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="default">{item.subjectCode}</Badge>
                            <Badge variant="accent">{item.sectionName}</Badge>
                          </div>
                          <p className="mt-1 truncate text-sm font-semibold text-ink">
                            {item.title}
                          </p>
                          <p className="text-xs text-muted">
                            {item.verifiedCount} / {item.totalStudents} verified
                            {deadline.formattedDate
                              ? ` • Due ${deadline.formattedDate}`
                              : ""}
                          </p>
                        </div>

                        <Badge
                          variant={
                            item.unverifiedCount > 0 ? "warning" : "success"
                          }
                          className="shrink-0"
                        >
                          {item.unverifiedCount > 0
                            ? `${item.unverifiedCount} pending`
                            : "All verified"}
                        </Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

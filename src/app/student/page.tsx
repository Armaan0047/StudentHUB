import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FlaskConical,
} from "lucide-react";
import {
  DeadlineBadge,
  ProgressStatusBadge,
  SubjectTypeBadge,
  SubmissionStatusBadge,
} from "@/components/student/status-badges";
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
  formatDateShort,
  getStudentPortalDataset,
} from "@/lib/queries/student";

export default async function StudentOverviewPage() {
  const { profile } = await requireRoleContext("student");
  const dataset = await getStudentPortalDataset(profile);
  const {
    context,
    assignments,
    labs,
    completion,
    upcomingDeadlines,
    recentVerifiedSubmissions,
    error,
  } = dataset;

  const assignmentCountBySubject = new Map<string, number>();
  for (const assignment of assignments) {
    assignmentCountBySubject.set(
      assignment.subjectId,
      (assignmentCountBySubject.get(assignment.subjectId) ?? 0) + 1,
    );
  }

  const labCountBySubject = new Map<string, number>();
  for (const lab of labs) {
    labCountBySubject.set(
      lab.subjectId,
      (labCountBySubject.get(lab.subjectId) ?? 0) + 1,
    );
  }

  return (
    <div className="space-y-6">
      {/* Header: Section & Semester */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1">
          <p className="text-xs font-semibold tracking-wide text-terracotta uppercase">
            {context.semester?.name ?? "B.Tech 2nd Year • PIET Jaipur"}
          </p>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Welcome, {profile.full_name}
          </h1>
          <p className="text-sm text-muted">
            {profile.roll_number
              ? `Roll No: ${profile.roll_number} • ${profile.department}`
              : profile.department}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {context.section ? (
            <Badge variant="default" className="px-3 py-1 text-xs">
              {context.section.displayName}
            </Badge>
          ) : (
            <Badge variant="warning" className="px-3 py-1 text-xs">
              Section Pending
            </Badge>
          )}
          {context.semester ? (
            <Badge variant="outline" className="font-mono text-xs">
              AY {context.semester.academicYear}
            </Badge>
          ) : null}
        </div>
      </div>

      {error ? (
        <ErrorState
          title="Unable to load your student dashboard"
          description={error}
        />
      ) : null}

      {!context.section ? (
        <EmptyState
          title="Section assignment pending"
          description="Your @poornima.org account has not been assigned to one of the 4 B.Tech 2nd-year sections (A–CS, B–CS, C–CS, or D–CS(R)) yet. Please contact your PIET CSE Academic Coordinator to activate your coursework feed."
        />
      ) : (
        <>
          {/* Personal Progress Summary */}
          <section aria-label="Personal completion summary">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Card>
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-muted">
                    <span>My Progress</span>
                    <CheckCircle2
                      className="h-4 w-4 text-success"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 font-serif text-2xl font-semibold text-ink sm:text-3xl">
                    {completion.completionPercent}%
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {completion.completedCount} of {completion.totalTasks} tasks
                    done
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-muted">
                    <span>Assignments</span>
                    <ClipboardList
                      className="h-4 w-4 text-navy"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 font-serif text-2xl font-semibold text-ink sm:text-3xl">
                    {completion.assignmentsCompleted}/{completion.assignmentsTotal}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Checklist completed
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-muted">
                    <span>Lab Experiments</span>
                    <FlaskConical
                      className="h-4 w-4 text-terracotta"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 font-serif text-2xl font-semibold text-ink sm:text-3xl">
                    {completion.labsCompleted}/{completion.labsTotal}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Experiments marked done
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-muted">
                    <span>Faculty Verified</span>
                    <Award
                      className="h-4 w-4 text-info"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 font-serif text-2xl font-semibold text-ink sm:text-3xl">
                    {completion.verifiedSubmissionsCount}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {completion.needsAttentionCount > 0
                      ? `${completion.needsAttentionCount} needs revision`
                      : "Official records"}
                  </p>
                </CardContent>
              </Card>
            </div>
          </section>

          {/* Upcoming Deadlines + Recent Verified Submissions */}
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <CalendarClock
                      className="h-4.5 w-4.5 text-terracotta"
                      aria-hidden="true"
                    />
                    Upcoming Deadlines
                  </CardTitle>
                  <CardDescription>
                    Active assignments &amp; lab experiments for{" "}
                    {context.section.displayName}.
                  </CardDescription>
                </div>
                <Link
                  href="/student/assignments"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline"
                >
                  View all
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </CardHeader>
              <CardContent>
                {upcomingDeadlines.length === 0 ? (
                  <EmptyState
                    title="No upcoming deadlines"
                    description="You have no pending dated assignments or lab experiments right now."
                  />
                ) : (
                  <ul className="divide-y divide-border">
                    {upcomingDeadlines.map((item) => (
                      <li key={`${item.targetType}-${item.id}`} className="py-3 first:pt-0 last:pb-0">
                        <Link
                          href={item.href}
                          className="group flex items-start justify-between gap-3 rounded-xl p-1.5 -mx-1.5 transition-colors hover:bg-surface-subtle"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink group-hover:text-navy">
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-xs text-muted">
                              {item.subtitle}
                              {item.deadline.formattedDate
                                ? ` • ${item.deadline.formattedDate}`
                                : ""}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <ProgressStatusBadge status={item.progressStatus} />
                              {item.submissionStatus ? (
                                <SubmissionStatusBadge
                                  status={item.submissionStatus}
                                />
                              ) : null}
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <DeadlineBadge
                              category={item.deadline.category}
                              label={item.deadline.label}
                            />
                            <p className="mt-1 text-[11px] text-muted">
                              {item.deadline.relativeText}
                            </p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Award
                      className="h-4.5 w-4.5 text-navy"
                      aria-hidden="true"
                    />
                    Recent Faculty Feedback
                  </CardTitle>
                  <CardDescription>
                    Read-only verified status, marks &amp; remarks from faculty.
                  </CardDescription>
                </div>
                <Link
                  href="/student/submissions"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline"
                >
                  All records
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </CardHeader>
              <CardContent>
                {recentVerifiedSubmissions.length === 0 ? (
                  <EmptyState
                    title="No faculty feedback yet"
                    description="Once faculty verify your assignments or lab files, your official status, marks, and remarks will appear here."
                  />
                ) : (
                  <ul className="divide-y divide-border">
                    {recentVerifiedSubmissions.map((item) => {
                      const verifiedDate = formatDateShort(item.verifiedAt);
                      return (
                        <li
                          key={item.id}
                          className="space-y-1.5 py-3 first:pt-0 last:pb-0"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-ink">
                                {item.targetType === "lab_experiment" &&
                                item.experimentNumber !== null
                                  ? `Exp ${item.experimentNumber}: ${item.title}`
                                  : item.title}
                              </p>
                              <p className="text-xs text-muted">
                                {item.subjectCode} • {item.subjectName}
                                {verifiedDate ? ` • ${verifiedDate}` : ""}
                              </p>
                            </div>
                            <div className="flex shrink-0 flex-col items-end gap-1">
                              <SubmissionStatusBadge
                                status={item.submissionStatus}
                              />
                              {item.marks !== null ? (
                                <span className="font-mono text-xs font-semibold text-ink">
                                  {item.marks}
                                  {item.maxMarks !== null
                                    ? ` / ${item.maxMarks}`
                                    : ""}
                                </span>
                              ) : null}
                            </div>
                          </div>
                          {item.facultyRemarks ? (
                            <p className="rounded-lg bg-canvas px-3 py-1.5 text-xs text-ink/90">
                              {item.facultyRemarks}
                            </p>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Quick Subject Cards */}
          <section aria-labelledby="subjects-heading" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2
                id="subjects-heading"
                className="flex items-center gap-2 font-serif text-xl font-semibold text-ink"
              >
                <BookOpen className="h-5 w-5 text-navy" aria-hidden="true" />
                Active Semester Subjects
              </h2>
              <span className="text-xs text-muted">
                {context.subjects.length} subjects
              </span>
            </div>

            {context.subjects.length === 0 ? (
              <EmptyState
                title="No subjects configured for this semester"
                description="Subjects for your active semester will appear here once published by the administration."
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {context.subjects.map((subject) => {
                  const aCount = assignmentCountBySubject.get(subject.id) ?? 0;
                  const lCount = labCountBySubject.get(subject.id) ?? 0;
                  const targetHref =
                    subject.subjectType === "lab"
                      ? `/student/labs?subject=${encodeURIComponent(subject.id)}`
                      : `/student/assignments?subject=${encodeURIComponent(subject.id)}`;

                  return (
                    <Link
                      key={subject.id}
                      href={targetHref}
                      className="group block rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-card)] transition-colors hover:border-navy/35 hover:bg-navy-soft/20"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-navy">
                          {subject.code}
                        </span>
                        <SubjectTypeBadge type={subject.subjectType} />
                      </div>
                      <h3 className="mt-2 line-clamp-2 text-sm font-semibold text-ink group-hover:text-navy">
                        {subject.name}
                      </h3>
                      <div className="mt-3 flex items-center justify-between text-xs text-muted">
                        <span>
                          {subject.subjectType === "lab"
                            ? `${lCount} ${lCount === 1 ? "experiment" : "experiments"}`
                            : subject.subjectType === "both"
                              ? `${aCount} assignments • ${lCount} labs`
                              : `${aCount} ${aCount === 1 ? "assignment" : "assignments"}`}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-navy">
                          Open
                          <ArrowRight
                            className="h-3 w-3 transition-transform group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

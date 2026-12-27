import { SubmissionsVerifier } from "@/components/teacher/submissions-verifier";
import { ErrorState } from "@/components/ui/state-feedback";
import { requireRoleContext } from "@/lib/auth/session";
import {
  getTeacherPortalDataset,
  getTeacherVerificationRoster,
  isValidTargetType,
  isValidUuid,
  type CourseworkTargetType,
} from "@/lib/queries/teacher";

export const dynamic = "force-dynamic";

export default async function TeacherSubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; id?: string }>;
}) {
  const [{ profile }, params] = await Promise.all([
    requireRoleContext("teacher"),
    searchParams,
  ]);

  const dataset = await getTeacherPortalDataset(profile);

  // Resolve selected target from query params or default to the first assignment/lab.
  let targetType: CourseworkTargetType | null = isValidTargetType(params.type)
    ? params.type
    : null;
  let targetId: string | null = isValidUuid(params.id) ? params.id : null;

  if (!targetType || !targetId) {
    const firstAssignment = dataset.assignments[0];
    const firstLab = dataset.labs[0];
    if (firstAssignment) {
      targetType = "assignment";
      targetId = firstAssignment.id;
    } else if (firstLab) {
      targetType = "lab_experiment";
      targetId = firstLab.id;
    }
  }

  const rosterResult =
    !dataset.error && targetType && targetId
      ? await getTeacherVerificationRoster(profile, { targetType, targetId })
      : { target: null, roster: [], progressSummary: null, error: null };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Submission Verification &amp; Grading
        </h1>
        <p className="mt-1 text-sm text-muted">
          Review section rosters, record faculty verification status, enter
          marks, and apply bulk verification across selected students.
        </p>
      </div>

      {dataset.error ? (
        <ErrorState
          title="Could not load faculty workspace"
          description={dataset.error}
        />
      ) : (
        <SubmissionsVerifier
          subjectGroups={dataset.context.subjectGroups}
          assignments={dataset.assignments}
          labs={dataset.labs}
          selectedTarget={rosterResult.target}
          initialRoster={rosterResult.roster}
          progressSummary={rosterResult.progressSummary}
          rosterError={rosterResult.error}
        />
      )}
    </div>
  );
}

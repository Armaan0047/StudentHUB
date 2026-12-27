import { ShieldCheck } from "lucide-react";
import { SubmissionStatusBadge } from "@/components/student/status-badges";
import {
  formatDateShort,
  type StudentSubmissionSummary,
} from "@/lib/queries/student-helpers";

export interface SubmissionReadonlyPanelProps {
  submission: StudentSubmissionSummary | null;
  maxMarks: number | null;
}

export function SubmissionReadonlyPanel({
  submission,
  maxMarks,
}: SubmissionReadonlyPanelProps) {
  const status = submission?.status ?? "pending";
  const verifiedDate = formatDateShort(submission?.verifiedAt ?? null);

  return (
    <div className="rounded-xl border border-border bg-surface-subtle/60 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted uppercase">
          <ShieldCheck className="h-3.5 w-3.5 text-navy" aria-hidden="true" />
          Faculty Verification (Read-Only)
        </span>
        <SubmissionStatusBadge status={status} />
      </div>

      <div className="mt-2.5 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-xs">
        <div>
          <span className="text-muted">Marks: </span>
          {submission?.marks !== null && submission?.marks !== undefined ? (
            <span className="font-mono font-semibold text-ink">
              {submission.marks}
              {maxMarks !== null ? ` / ${maxMarks}` : ""}
            </span>
          ) : (
            <span className="text-muted">Not graded yet</span>
          )}
        </div>

        {verifiedDate ? (
          <div>
            <span className="text-muted">Verified: </span>
            <span className="font-medium text-ink">{verifiedDate}</span>
          </div>
        ) : null}
      </div>

      {submission?.facultyRemarks ? (
        <p className="mt-2 rounded-lg border border-border/80 bg-surface px-3 py-2 text-xs leading-relaxed text-ink">
          <span className="font-semibold text-muted">Faculty remarks: </span>
          {submission.facultyRemarks}
        </p>
      ) : (
        <p className="mt-1.5 text-xs text-muted">
          {status === "pending"
            ? "Awaiting physical or in-class verification by your subject faculty."
            : "No additional faculty remarks recorded."}
        </p>
      )}
    </div>
  );
}

import { Badge, type BadgeVariant } from "@/components/ui/badge";
import type { DeadlineCategory } from "@/lib/queries/student-helpers";
import type {
  ProgressStatus,
  SubmissionStatus,
  SubjectType,
} from "@/lib/supabase/database.types";

const progressMeta: Record<
  ProgressStatus,
  { label: string; variant: BadgeVariant }
> = {
  not_started: { label: "Not Started", variant: "outline" },
  in_progress: { label: "In Progress", variant: "info" },
  completed: { label: "Completed", variant: "success" },
};

const submissionMeta: Record<
  SubmissionStatus,
  { label: string; variant: BadgeVariant }
> = {
  pending: { label: "Pending Review", variant: "outline" },
  submitted: { label: "Submitted", variant: "info" },
  verified: { label: "Verified", variant: "success" },
  needs_revision: { label: "Needs Revision", variant: "warning" },
  rejected: { label: "Rejected", variant: "danger" },
};

const deadlineMeta: Record<DeadlineCategory, BadgeVariant> = {
  overdue: "danger",
  due_soon: "warning",
  upcoming: "default",
  no_deadline: "outline",
};

const subjectTypeMeta: Record<
  SubjectType,
  { label: string; variant: BadgeVariant }
> = {
  theory: { label: "Theory", variant: "default" },
  lab: { label: "Lab", variant: "accent" },
  both: { label: "Theory + Lab", variant: "info" },
};

export function ProgressStatusBadge({ status }: { status: ProgressStatus }) {
  const { label, variant } = progressMeta[status];
  return <Badge variant={variant}>{label}</Badge>;
}

export function SubmissionStatusBadge({
  status,
}: {
  status: SubmissionStatus;
}) {
  const { label, variant } = submissionMeta[status];
  return <Badge variant={variant}>{label}</Badge>;
}

export function DeadlineBadge({
  category,
  label,
}: {
  category: DeadlineCategory;
  label: string;
}) {
  return <Badge variant={deadlineMeta[category]}>{label}</Badge>;
}

export function SubjectTypeBadge({ type }: { type: SubjectType }) {
  const { label, variant } = subjectTypeMeta[type];
  return <Badge variant={variant}>{label}</Badge>;
}

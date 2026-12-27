import { LoadingState, Skeleton } from "@/components/ui/state-feedback";

export default function StudentSubmissionsLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <LoadingState
        title="Loading verified submissions"
        description="Fetching official faculty-verified statuses, marks, and remarks."
      />
    </div>
  );
}

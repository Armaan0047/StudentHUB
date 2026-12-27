import { LoadingState, Skeleton } from "@/components/ui/state-feedback";

export default function StudentAssignmentsLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <LoadingState
        title="Loading assignments"
        description="Fetching published assignments, private materials, and your completion checklist."
      />
    </div>
  );
}

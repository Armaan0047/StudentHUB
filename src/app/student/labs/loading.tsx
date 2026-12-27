import { LoadingState, Skeleton } from "@/components/ui/state-feedback";

export default function StudentLabsLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <LoadingState
        title="Loading laboratory experiments"
        description="Fetching lab manuals, experiment aims, and verification status for your section."
      />
    </div>
  );
}

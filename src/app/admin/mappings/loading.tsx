import { Skeleton } from "@/components/ui/state-feedback";

export default function AdminMappingsLoading() {
  return (
    <div
      className="space-y-6"
      role="status"
      aria-label="Loading teacher mappings"
    >
      <div>
        <Skeleton className="h-8 w-72" />
        <Skeleton className="mt-2 h-4 w-96" />
      </div>
      <div className="space-y-4 rounded-2xl border border-border bg-surface p-6">
        <Skeleton className="h-5 w-56" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="grid gap-2 sm:grid-cols-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
      <div className="space-y-2 rounded-2xl border border-border bg-surface p-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}

import { Skeleton } from "@/components/ui/state-feedback";

export default function AdminAcademicsLoading() {
  return (
    <div
      className="space-y-6"
      role="status"
      aria-label="Loading academic structure"
    >
      <div>
        <Skeleton className="h-8 w-56" />
        <Skeleton className="mt-2 h-4 w-96" />
      </div>
      <div className="flex gap-2 rounded-2xl border border-border bg-surface p-2">
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-9 w-28" />
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="space-y-3">
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-20 w-full rounded-2xl" />
      </div>
    </div>
  );
}

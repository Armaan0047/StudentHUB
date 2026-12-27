import { Skeleton } from "@/components/ui/state-feedback";

export default function TeacherSubmissionsLoading() {
  return (
    <div
      className="space-y-6"
      role="status"
      aria-label="Loading submission verification workspace"
    >
      <div className="space-y-2">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="rounded-2xl border border-border bg-surface p-5">
        <div className="grid gap-3 md:grid-cols-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-border bg-surface p-4"
          >
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="mt-3 h-7 w-12" />
          </div>
        ))}
      </div>
      <div className="space-y-3 rounded-2xl border border-border bg-surface p-6">
        <Skeleton className="h-5 w-60" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}

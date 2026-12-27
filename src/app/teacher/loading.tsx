import { Skeleton } from "@/components/ui/state-feedback";

export default function TeacherOverviewLoading() {
  return (
    <div
      className="space-y-6"
      role="status"
      aria-label="Loading faculty overview"
    >
      <div className="rounded-2xl border border-border bg-surface p-6">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-2 h-8 w-72" />
        <Skeleton className="mt-2 h-4 w-56" />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-border bg-surface p-4"
          >
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="mt-3 h-7 w-14" />
            <Skeleton className="mt-2 h-3 w-28" />
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-border bg-surface p-6 xl:col-span-7">
          <Skeleton className="h-5 w-52" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
        <div className="space-y-3 rounded-2xl border border-border bg-surface p-6 xl:col-span-5">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </div>
    </div>
  );
}

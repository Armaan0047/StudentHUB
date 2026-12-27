import { Skeleton } from "@/components/ui/state-feedback";

export default function AdminOverviewLoading() {
  return (
    <div
      className="space-y-6"
      role="status"
      aria-label="Loading administration overview"
    >
      <div className="rounded-2xl border border-border bg-surface p-6">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="mt-2 h-8 w-80" />
        <Skeleton className="mt-2 h-4 w-64" />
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
          <Skeleton className="h-5 w-48" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
        <div className="space-y-3 rounded-2xl border border-border bg-surface p-6 xl:col-span-5">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      </div>
    </div>
  );
}

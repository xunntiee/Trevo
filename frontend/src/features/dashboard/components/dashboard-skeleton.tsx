import { Skeleton } from "@/components/ui/skeleton";

export function DashboardSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <Skeleton className="h-10 w-44 rounded-xl" />
        <div className="flex flex-wrap gap-3">
          <Skeleton className="h-10 w-72 rounded-xl" />
          <Skeleton className="h-10 w-[520px] rounded-xl" />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={`dashboard-metric-${index}`} className="h-32 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Skeleton className="h-[560px] rounded-2xl" />
        <div className="grid gap-4">
          <Skeleton className="h-[270px] rounded-2xl" />
          <Skeleton className="h-[270px] rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

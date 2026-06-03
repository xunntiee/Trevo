import { Skeleton } from "@/components/ui/skeleton";

export function StockSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-36 rounded-3xl" />
      <div className="grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
        <Skeleton className="h-[520px] rounded-2xl" />
        <Skeleton className="h-[620px] rounded-2xl" />
      </div>
    </div>
  );
}

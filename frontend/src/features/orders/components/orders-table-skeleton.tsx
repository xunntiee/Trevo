import { Skeleton } from "@/components/ui/skeleton";

export function OrdersTableSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 7 }).map((_, index) => (
        <div
          key={`orders-row-skeleton-${index}`}
          className="grid grid-cols-[1.3fr_1.2fr_0.8fr_1fr_1fr_0.9fr_0.9fr_1fr_0.9fr_80px] items-center gap-3 rounded-2xl border border-border/70 px-4 py-4"
        >
          {Array.from({ length: 10 }).map((__, cellIndex) => (
            <Skeleton
              key={`orders-row-skeleton-${index}-cell-${cellIndex}`}
              className={`h-4 ${cellIndex === 0 ? "w-28" : cellIndex === 9 ? "ml-auto w-10" : "w-full"}`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

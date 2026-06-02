import { Skeleton } from "@/components/ui/skeleton";

export function PosSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-20 rounded-2xl" />
      <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
        <Skeleton className="h-[640px] rounded-2xl" />
        <Skeleton className="h-[640px] rounded-2xl" />
      </div>
    </div>
  );
}

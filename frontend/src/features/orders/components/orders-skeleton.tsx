import { Skeleton } from "@/components/ui/skeleton";

export function OrdersSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-36 rounded-3xl" />
      <Skeleton className="h-36 rounded-2xl" />
      <Skeleton className="h-[440px] rounded-2xl" />
    </div>
  );
}

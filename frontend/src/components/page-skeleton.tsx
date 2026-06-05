import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type PageSkeletonVariant = "list" | "detail" | "dashboard" | "form";

type PageSkeletonProps = {
  variant?: PageSkeletonVariant;
  className?: string;
};

/**
 * Skeleton loading thống nhất cho các page chính.
 *
 * Variants:
 *  - `list` (mặc định) — header + filters + bảng (cho Products/Customers/Orders/Suppliers...).
 *  - `detail` — header + 2 panel chi tiết (cho OrderDetail/CustomerDetail/PurchaseOrderDetail).
 *  - `dashboard` — header + KPI row + chart + 2 panel.
 *  - `form` — header + 1 card form lớn (cho dialog full page hoặc page chỉ chứa form).
 *
 * Component này thay thế các `function XxxSkeleton()` rải rác trong từng page.
 * Page chuyên biệt có shape khác (POS, RevenueReport) vẫn dùng skeleton riêng.
 */
export function PageSkeleton({ variant = "list", className }: PageSkeletonProps) {
  if (variant === "dashboard") {
    return (
      <div className={cn("space-y-4 py-4", className)}>
        <Skeleton className="h-36 rounded-3xl" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={`dashboard-kpi-${index}`} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-[320px] rounded-2xl" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-[260px] rounded-2xl" />
          <Skeleton className="h-[260px] rounded-2xl" />
        </div>
      </div>
    );
  }

  if (variant === "detail") {
    return (
      <div className={cn("space-y-4 py-4", className)}>
        <Skeleton className="h-32 rounded-3xl" />
        <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <Skeleton className="h-[420px] rounded-2xl" />
          <Skeleton className="h-[420px] rounded-2xl" />
        </div>
      </div>
    );
  }

  if (variant === "form") {
    return (
      <div className={cn("space-y-4 py-4", className)}>
        <Skeleton className="h-32 rounded-3xl" />
        <Skeleton className="h-[520px] rounded-2xl" />
      </div>
    );
  }

  // list (default)
  return (
    <div className={cn("space-y-4 py-4", className)}>
      <Skeleton className="h-32 rounded-3xl" />
      <div className="grid gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={`page-skeleton-stat-${index}`} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-[440px] rounded-2xl" />
    </div>
  );
}

import { AlertTriangle, PackageSearch } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DashboardStockRisk } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type DashboardStockRiskCardProps = {
  rows: DashboardStockRisk[];
  onRowClick?: (id: string) => void;
};

export function DashboardStockRiskCard({ rows, onRowClick }: DashboardStockRiskCardProps) {
  return (
    <Card className="border-border shadow-sm shadow-black/[0.02] border-amber-500/20 bg-amber-500/[0.01]">
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
        <div className="space-y-1">
          <CardTitle className="text-lg flex items-center gap-2 text-amber-600 dark:text-amber-500">
            <AlertTriangle className="size-5 shrink-0" />
            Cảnh báo rủi ro tồn kho
          </CardTitle>
          <CardDescription className="text-sm">
            Sản phẩm đã hết hàng hoặc sắp chạm ngưỡng tồn kho an toàn
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title="Kho hàng an toàn"
            description="Không có sản phẩm nào nằm trong danh mục cảnh báo tồn kho thấp."
            className="min-h-[140px]"
          />
        ) : (
          <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
            {rows.map((row) => {
              const isOut = row.currentStock === 0;
              return (
                <div
                  key={row.id}
                  className={cn(
                    "flex items-center justify-between gap-3 p-2.5 rounded-xl border border-border/60 bg-background transition-all duration-200",
                    onRowClick && "cursor-pointer hover:bg-muted/40 hover:border-border"
                  )}
                  onClick={onRowClick ? () => onRowClick(row.id) : undefined}
                >
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-foreground truncate">{row.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Ngưỡng an toàn: {row.lowStockThreshold ?? row.reorderPoint ?? 0}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Tồn: <span className={cn("font-bold text-sm", isOut ? "text-rose-500" : "text-amber-500")}>{row.currentStock}</span>
                    </span>
                    <Badge
                      variant={isOut ? "destructive" : "secondary"}
                      className={cn("rounded-lg text-[10px] uppercase font-semibold tracking-wider px-2 py-0.5", !isOut && "bg-amber-100 text-amber-800 dark:bg-amber-900/35 dark:text-amber-400 hover:bg-amber-100")}
                    >
                      {isOut ? "Hết hàng" : "Sắp hết"}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

import type { LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

type DashboardRankingRow = {
  key: string;
  name: string;
  value: string;
  numericValue?: number;
};

type DashboardRankingCardProps = {
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
  emptyIcon: LucideIcon;
  valueLabel: string;
  rows: DashboardRankingRow[];
  onRowClick?: (key: string) => void;
};

export function DashboardRankingCard({
  title,
  description,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  valueLabel: _valueLabel,
  rows,
  onRowClick,
}: DashboardRankingCardProps) {
  return (
    <Card className="border-border shadow-sm shadow-black/[0.02]">
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
        <CardDescription className="text-sm">{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <EmptyState
            icon={emptyIcon}
            title={emptyTitle}
            description={emptyDescription}
            className="min-h-[180px]"
          />
        ) : (
          <div className="space-y-3.5">
            {rows.map((row, index) => {
              const rank = index + 1;
              const maxVal = Math.max(...rows.map((r) => r.numericValue ?? 0), 1);
              const percent = Math.min(100, Math.max(0, ((row.numericValue ?? 0) / maxVal) * 100));

              // Colors for top 3 rank circles
              const rankBg =
                rank === 1
                  ? "bg-amber-500 text-white font-bold"
                  : rank === 2
                  ? "bg-slate-300 text-slate-800 font-bold dark:bg-slate-400 dark:text-slate-900"
                  : rank === 3
                  ? "bg-amber-600/80 text-white font-bold dark:bg-amber-700/80"
                  : "bg-muted text-muted-foreground";

              return (
                <div
                  key={row.key}
                  className={cn(
                    "flex items-center gap-3.5 p-2 rounded-xl transition-all duration-200 border border-transparent",
                    onRowClick && "cursor-pointer hover:bg-muted/30 hover:border-border/50"
                  )}
                  onClick={onRowClick ? () => onRowClick(row.key) : undefined}
                >
                  {/* Rank Badge */}
                  <div className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] shadow-sm",
                    rankBg
                  )}>
                    {rank}
                  </div>

                  {/* Name and Progress bar */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-sm text-foreground truncate hover:underline underline-offset-2">
                        {row.name}
                      </span>
                      <span className="font-semibold text-sm text-foreground shrink-0">
                        {row.value}
                      </span>
                    </div>
                    {/* Progress Bar */}
                    <div className="w-full bg-muted/65 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500 ease-out",
                          rank === 1
                            ? "bg-amber-500"
                            : rank === 2
                            ? "bg-slate-400"
                            : rank === 3
                            ? "bg-amber-600/70 dark:bg-amber-700/70"
                            : "bg-primary/50"
                        )}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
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

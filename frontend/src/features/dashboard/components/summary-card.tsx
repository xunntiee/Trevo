import type { LucideIcon } from "lucide-react";
import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type SummaryCardProps = {
  title: string;
  value: string;
  delta: string;
  icon: LucideIcon;
  onClick?: () => void;
};

export function SummaryCard({ title, value, delta, icon: Icon, onClick }: SummaryCardProps) {
  const compareMatch = delta.match(/^([+-]?\d[\d.,]*%?)\s+(.*)$/u);
  const compareValue = compareMatch?.[1] ?? null;
  const compareText = compareMatch?.[2] ?? delta;
  const isZero = compareValue ? /^-?0(?:[.,]0+)?%?$/u.test(compareValue) : false;
  const isPositive = Boolean(compareValue && compareValue.startsWith("+") && !isZero);
  const isNegative = Boolean(compareValue && compareValue.startsWith("-") && !isZero);

  return (
    <Card
      className={cn(
        "overflow-hidden border-border bg-card shadow-sm shadow-black/[0.02] hover:-translate-y-1 hover:shadow-md transition-all duration-300",
        onClick && "cursor-pointer hover:bg-muted/10",
      )}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      <CardContent className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-[14px] font-medium text-muted-foreground">{title}</p>
            <p className="text-[clamp(1.15rem,1.6vw,1.35rem)] font-semibold leading-tight tracking-tight text-foreground">
              {value}
            </p>
          </div>
          <div className="shrink-0 rounded-xl border border-border bg-background p-2 shadow-sm">
            <Icon className="size-4 text-muted-foreground" />
          </div>
        </div>
        
        <div className="flex items-center gap-1.5 flex-wrap">
          {isPositive ? (
            <span className="inline-flex items-center gap-0.5 rounded-lg bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <ArrowUpRight className="size-3.5" />
              {compareValue}
            </span>
          ) : isNegative ? (
            <span className="inline-flex items-center gap-0.5 rounded-lg bg-rose-500/10 px-2 py-0.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
              <ArrowDownRight className="size-3.5" />
              {compareValue}
            </span>
          ) : null}
          
          <span className="text-xs text-muted-foreground">
            {isPositive || isNegative ? compareText : delta}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

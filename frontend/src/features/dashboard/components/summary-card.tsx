import type { LucideIcon } from "lucide-react";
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
  return (
    <Card
      className={cn(
        "overflow-hidden border-border shadow-sm shadow-black/[0.02]",
        onClick && "cursor-pointer transition-colors hover:bg-muted/20",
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
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-[15px] font-medium text-foreground">{title}</p>
            <p className="text-[clamp(1.25rem,2vw,1.75rem)] font-semibold leading-tight tracking-tight text-foreground">
              {value}
            </p>
          </div>
          <div className="shrink-0 rounded-xl border border-border bg-background p-2.5">
            <Icon className="size-5 text-muted-foreground" />
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{delta}</p>
      </CardContent>
    </Card>
  );
}

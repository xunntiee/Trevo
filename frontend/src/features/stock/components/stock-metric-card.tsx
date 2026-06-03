import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

type StockMetricCardProps = {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
};

export function StockMetricCard({ icon: Icon, label, value, hint }: StockMetricCardProps) {
  return (
    <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-semibold tracking-tight">{value}</p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-muted/20 p-3">
            <Icon className="size-5 text-muted-foreground" />
          </div>
        </div>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

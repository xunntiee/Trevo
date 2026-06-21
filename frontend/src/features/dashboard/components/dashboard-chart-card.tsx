import { CircleDollarSign } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TooltipProps } from "recharts";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/order-ui";
import { formatAxisCurrency, formatInteger } from "../utils";
import type { ChartMetric, ChartOption, DashboardChartPoint } from "../types";

type CustomTooltipProps = TooltipProps<number, string> & {
  formatter: (value: number) => string;
  activeOption: ChartOption;
};

const CustomTooltip = ({ active, payload, label, formatter, activeOption }: CustomTooltipProps) => {
  if (active && payload && payload.length) {
    const currentVal = (payload.find((p) => p.dataKey === activeOption.key)?.value as number) ?? 0;
    const previousKey = `previous${activeOption.key.charAt(0).toUpperCase()}${activeOption.key.slice(1)}`;
    const prevVal = (payload.find((p) => p.dataKey === previousKey)?.value as number) ?? 0;

    let diffPercent = "";
    if (prevVal > 0) {
      const diff = ((currentVal - prevVal) / prevVal) * 100;
      diffPercent = `${diff > 0 ? "+" : ""}${diff.toFixed(1)}%`;
    } else if (currentVal > 0) {
      diffPercent = "+100%";
    } else {
      diffPercent = "0.0%";
    }

    const isPositive = !diffPercent.startsWith("-") && diffPercent !== "0.0%";
    const isZero = diffPercent === "0.0%";

    return (
      <div className="rounded-xl border border-border bg-background/95 p-3 shadow-md backdrop-blur-sm text-xs space-y-1.5 min-w-[185px]">
        <p className="font-semibold text-foreground">Ngày {label}</p>
        <div className="flex justify-between items-center gap-4">
          <span className="text-muted-foreground flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: activeOption.color }} />
            Kỳ này:
          </span>
          <span className="font-semibold text-foreground">{formatter(currentVal)}</span>
        </div>
        <div className="flex justify-between items-center gap-4">
          <span className="text-muted-foreground flex items-center gap-1.5">
            <span className="size-2 rounded-full opacity-40" style={{ backgroundColor: activeOption.color }} />
            Kỳ trước:
          </span>
          <span className="font-medium text-muted-foreground">{formatter(prevVal)}</span>
        </div>
        <div className="border-t border-border/60 pt-1 flex justify-between items-center gap-4">
          <span className="text-muted-foreground">Thay đổi:</span>
          <span className={cn(
            "font-semibold",
            isZero ? "text-muted-foreground" : isPositive ? "text-emerald-500" : "text-rose-500"
          )}>
            {diffPercent}
          </span>
        </div>
      </div>
    );
  }
  return null;
};

type DashboardChartCardProps = {
  rows: DashboardChartPoint[];
  options: ChartOption[];
  metric: ChartMetric;
  onMetricChange: (metric: ChartMetric) => void;
};

export function DashboardChartCard({
  rows,
  options,
  metric,
  onMetricChange,
}: DashboardChartCardProps) {
  const activeOption = options.find((option) => option.key === metric) ?? options[0];
  const previousKey = `previous${activeOption.key.charAt(0).toUpperCase()}${activeOption.key.slice(1)}`;
  const isChartEmpty = rows.every((row) => row[activeOption.key] === 0 && row[previousKey] === 0);

  return (
    <Card className="border-border shadow-sm shadow-black/[0.02]">
      <CardHeader className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <CardTitle className="text-lg">Biểu đồ phát triển</CardTitle>
            <CardDescription className="text-sm">
              Theo dõi biến động và xu hướng so với kỳ trước
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {options.map((option) => (
              <Button
                key={option.key}
                variant={metric === option.key ? "secondary" : "ghost"}
                size="sm"
                className={cn(
                  "rounded-xl px-3 transition-all duration-200",
                  metric === option.key && "border border-border bg-muted shadow-none font-medium",
                )}
                onClick={() => onMetricChange(option.key)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="h-[360px]">
          {isChartEmpty ? (
            <EmptyState
              icon={CircleDollarSign}
              title="Chưa có dữ liệu phát triển"
              description="Biểu đồ sẽ hiển thị xu hướng ngay khi Trevo có giao dịch hoặc khách hàng mới trong kỳ đã chọn."
              className="min-h-[320px]"
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={rows} margin={{ left: 8, right: 10, top: 12, bottom: 0 }}>
                <defs>
                  <linearGradient id="dashboard-active-gradient" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="5%" stopColor={activeOption.color} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={activeOption.color} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={22} />
                <YAxis
                  width={72}
                  tickMargin={8}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) =>
                    activeOption.formatter === formatCurrency
                      ? formatAxisCurrency(Number(value))
                      : formatInteger(Number(value))
                  }
                />
                <Tooltip
                  content={
                    <CustomTooltip
                      formatter={activeOption.formatter}
                      activeOption={activeOption}
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey={previousKey}
                  stroke={activeOption.color}
                  strokeDasharray="4 4"
                  strokeOpacity={0.4}
                  fill="none"
                  strokeWidth={2}
                  name="Kỳ trước"
                />
                <Area
                  type="monotone"
                  dataKey={activeOption.key}
                  stroke={activeOption.color}
                  fill="url(#dashboard-active-gradient)"
                  strokeWidth={2.5}
                  name="Kỳ này"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-5 border-t border-border pt-4 text-sm">
          {options.map((option) => (
            <div key={option.key} className="flex items-center gap-2 text-muted-foreground">
              <span className="size-3 rounded-[4px]" style={{ backgroundColor: option.color }} />
              <span>{option.label}</span>
            </div>
          ))}
          <div className="flex items-center gap-2 text-muted-foreground sm:ml-auto">
            <span className="h-[2px] w-6 border-t-2 border-dashed border-muted-foreground/50" />
            <span className="text-xs">Đường nét đứt: So sánh kỳ trước</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

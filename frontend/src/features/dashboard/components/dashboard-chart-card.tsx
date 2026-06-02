import { CircleDollarSign } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
  const isChartEmpty = rows.every((row) => row[activeOption.key] === 0);

  return (
    <Card className="border-border shadow-sm shadow-black/[0.02]">
      <CardHeader className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <CardTitle className="text-lg">Biểu đồ phát triển</CardTitle>
            <CardDescription className="text-sm">
              Theo dõi biến động và xu hướng theo thời gian
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {options.map((option) => (
              <Button
                key={option.key}
                variant={metric === option.key ? "secondary" : "ghost"}
                size="sm"
                className={cn(
                  "rounded-xl px-4",
                  metric === option.key && "border border-border bg-muted shadow-none",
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
              <AreaChart data={rows} margin={{ left: -18, right: 10, top: 12, bottom: 0 }}>
                <defs>
                  <linearGradient id="dashboard-active-gradient" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="5%" stopColor={activeOption.color} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={activeOption.color} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={22} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) =>
                    activeOption.formatter === formatCurrency
                      ? formatAxisCurrency(Number(value))
                      : formatInteger(Number(value))
                  }
                />
                <Tooltip
                  formatter={(value: number) => [activeOption.formatter(value), activeOption.label]}
                  labelFormatter={(label) => `Ngày ${label}`}
                />
                <Area
                  type="monotone"
                  dataKey={activeOption.key}
                  stroke={activeOption.color}
                  fill="url(#dashboard-active-gradient)"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey={activeOption.key}
                  stroke={activeOption.color}
                  dot={false}
                  strokeWidth={2.5}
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
        </div>
      </CardContent>
    </Card>
  );
}

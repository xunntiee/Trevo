import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  CircleDollarSign,
  FileText,
  Package2,
  ReceiptText,
  Truck,
  UserRoundPlus,
} from "lucide-react";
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
import { StatePanel } from "@/components/state-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Link, useNavigate } from "react-router-dom";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import { authClient } from "@/lib/auth-client";
import {
  getDashboardChart,
  getDashboardSummary,
  getDashboardTopCustomers,
  getDashboardTopProducts,
} from "@/lib/api-client";
import type {
  DashboardChartRow,
  DashboardSummaryMetrics,
  DashboardTopCustomer,
  DashboardTopProduct,
} from "@/lib/api-client";
import { formatCurrency } from "@/lib/order-ui";
import { cn } from "@/lib/utils";

type DashboardFocus = "sales" | "cashflow" | "customers";
type PeriodPreset = "today" | "week" | "month" | "quarter" | "year";
type ChartMetric =
  | "revenue"
  | "profit"
  | "orders"
  | "newCustomers"
  | "cashIn"
  | "cashOut"
  | "cashNet"
  | "buyers";

type StatCardData = {
  title: string;
  value: string;
  delta: string;
  icon: typeof CircleDollarSign;
  href?: string;
};

type ChartOption = {
  key: ChartMetric;
  label: string;
  color: string;
  formatter: (value: number) => string;
};

const FOCUS_OPTIONS: Array<{ key: DashboardFocus; label: string }> = [
  { key: "sales", label: "Doanh số" },
  { key: "cashflow", label: "Dòng tiền" },
  { key: "customers", label: "Khách hàng" },
];

const PERIOD_OPTIONS: Array<{ key: PeriodPreset; label: string }> = [
  { key: "today", label: "Hôm nay" },
  { key: "week", label: "Tuần này" },
  { key: "month", label: "Tháng này" },
  { key: "quarter", label: "Quý này" },
  { key: "year", label: "Năm này" },
];

const CHART_OPTIONS: Record<DashboardFocus, ChartOption[]> = {
  sales: [
    { key: "revenue", label: "Doanh thu", color: "#f59e0b", formatter: formatCurrency },
    { key: "profit", label: "Lợi nhuận", color: "#2563eb", formatter: formatCurrency },
    { key: "orders", label: "Đơn hàng", color: "#9ca3af", formatter: formatInteger },
    { key: "newCustomers", label: "Khách mới", color: "#d1d5db", formatter: formatInteger },
  ],
  cashflow: [
    { key: "cashIn", label: "Tiền vào", color: "#16a34a", formatter: formatCurrency },
    { key: "cashOut", label: "Tiền ra", color: "#ef4444", formatter: formatCurrency },
    { key: "cashNet", label: "Tiền thuần", color: "#2563eb", formatter: formatCurrency },
  ],
  customers: [
    { key: "newCustomers", label: "Khách mới", color: "#0f172a", formatter: formatInteger },
    { key: "buyers", label: "Khách mua", color: "#2563eb", formatter: formatInteger },
    { key: "orders", label: "Đơn hàng", color: "#9ca3af", formatter: formatInteger },
  ],
};

// ---------------------------------------------------------------------------
// Date helpers
// ---------------------------------------------------------------------------

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function endOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(23, 59, 59, 999);
  return next;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function addMilliseconds(date: Date, amount: number) {
  return new Date(date.getTime() + amount);
}

function startOfWeek(date: Date) {
  const current = startOfDay(date);
  const day = current.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(current, diff);
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function endOfMonth(date: Date) {
  return endOfDay(new Date(date.getFullYear(), date.getMonth() + 1, 0));
}

function startOfQuarter(date: Date) {
  const month = date.getMonth();
  const quarterStartMonth = Math.floor(month / 3) * 3;
  return new Date(date.getFullYear(), quarterStartMonth, 1);
}

function endOfQuarter(date: Date) {
  const month = date.getMonth();
  const quarterStartMonth = Math.floor(month / 3) * 3;
  return endOfDay(new Date(date.getFullYear(), quarterStartMonth + 3, 0));
}

function startOfYear(date: Date) {
  return new Date(date.getFullYear(), 0, 1);
}

function endOfYear(date: Date) {
  return endOfDay(new Date(date.getFullYear(), 11, 31));
}

function buildWindowRange(preset: PeriodPreset) {
  const now = new Date();
  const safeNow = now < endOfDay(now) ? now : endOfDay(now);

  if (preset === "today") {
    const displayStart = startOfDay(now);
    const displayEnd = endOfDay(now);
    const previousStart = addDays(displayStart, -1);

    return {
      displayStart,
      displayEnd,
      activeEnd: safeNow,
      previousStart,
      previousEnd: addMilliseconds(previousStart, safeNow.getTime() - displayStart.getTime()),
    };
  }

  if (preset === "week") {
    const displayStart = startOfWeek(now);
    const displayEnd = endOfDay(addDays(displayStart, 6));
    const previousStart = addDays(displayStart, -7);

    return {
      displayStart,
      displayEnd,
      activeEnd: safeNow,
      previousStart,
      previousEnd: addMilliseconds(previousStart, safeNow.getTime() - displayStart.getTime()),
    };
  }

  if (preset === "month") {
    const displayStart = startOfMonth(now);
    const displayEnd = endOfMonth(now);
    const previousAnchor = addDays(displayStart, -1);
    const previousStart = startOfMonth(previousAnchor);

    return {
      displayStart,
      displayEnd,
      activeEnd: safeNow,
      previousStart,
      previousEnd: addMilliseconds(previousStart, safeNow.getTime() - displayStart.getTime()),
    };
  }

  if (preset === "quarter") {
    const displayStart = startOfQuarter(now);
    const displayEnd = endOfQuarter(now);
    const previousAnchor = addDays(displayStart, -1);
    const previousStart = startOfQuarter(previousAnchor);

    return {
      displayStart,
      displayEnd,
      activeEnd: safeNow,
      previousStart,
      previousEnd: addMilliseconds(previousStart, safeNow.getTime() - displayStart.getTime()),
    };
  }

  const displayStart = startOfYear(now);
  const displayEnd = endOfYear(now);
  const previousAnchor = addDays(displayStart, -1);
  const previousStart = startOfYear(previousAnchor);

  return {
    displayStart,
    displayEnd,
    activeEnd: safeNow,
    previousStart,
    previousEnd: addMilliseconds(previousStart, safeNow.getTime() - displayStart.getTime()),
  };
}

// ---------------------------------------------------------------------------
// Format helpers
// ---------------------------------------------------------------------------

function formatInteger(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    maximumFractionDigits: 0,
  }).format(value);
}

function formatAxisCurrency(value: number) {
  if (value >= 1_000_000_000) {
    return `${Math.round(value / 100_000_000) / 10}B`;
  }
  if (value >= 1_000_000) {
    return `${Math.round(value / 100_000) / 10}M`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 100) / 10}K`;
  }
  return `${Math.round(value)}`;
}

function formatDateLabel(date: Date) {
  return new Intl.DateTimeFormat("vi-VN", {
    month: "long",
    day: "2-digit",
    year: "numeric",
  }).format(date);
}

function formatShortDate(date: Date) {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
  }).format(date);
}

function formatPercentDelta(current: number, previous: number) {
  if (previous <= 0) {
    return "— 0.0% so với kỳ trước";
  }

  const delta = ((current - previous) / previous) * 100;
  const prefix = delta > 0 ? "+" : "";
  return `${prefix}${delta.toFixed(1)}% so với kỳ trước`;
}

function formatCountDelta(current: number, previous: number) {
  const delta = current - previous;
  if (delta === 0) {
    return "— 0 so với kỳ trước";
  }

  const prefix = delta > 0 ? "+" : "";
  return `${prefix}${formatInteger(delta)} so với kỳ trước`;
}

// ---------------------------------------------------------------------------
// Skeleton
// ---------------------------------------------------------------------------

function DashboardSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <Skeleton className="h-10 w-44 rounded-xl" />
        <div className="flex flex-wrap gap-3">
          <Skeleton className="h-10 w-72 rounded-xl" />
          <Skeleton className="h-10 w-[520px] rounded-xl" />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={`dashboard-metric-${index}`} className="h-32 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Skeleton className="h-[560px] rounded-2xl" />
        <div className="grid gap-4">
          <Skeleton className="h-[270px] rounded-2xl" />
          <Skeleton className="h-[270px] rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Summary card builders
// ---------------------------------------------------------------------------

function buildSalesCards(
  current: DashboardSummaryMetrics,
  previous: DashboardSummaryMetrics,
): StatCardData[] {
  return [
    {
      title: "Tổng doanh thu",
      value: formatCurrency(current.revenue),
      delta: formatPercentDelta(current.revenue, previous.revenue),
      icon: CircleDollarSign,
      href: "/orders?paymentStatus=paid",
    },
    {
      title: "Sản phẩm đã bán",
      value: formatInteger(current.unitsSold),
      delta: formatCountDelta(current.unitsSold, previous.unitsSold),
      icon: Package2,
      href: "/products",
    },
    {
      title: "Tổng đơn",
      value: formatInteger(current.orderCount),
      delta: formatCountDelta(current.orderCount, previous.orderCount),
      icon: ReceiptText,
      href: "/orders",
    },
    {
      title: "Đang xử lý",
      value: formatInteger(current.processingOrders),
      delta: "— Theo dõi đơn chưa hoàn tất",
      icon: Truck,
      href: "/orders?status=pending",
    },
    {
      title: "Khách mới",
      value: formatInteger(current.newCustomers),
      delta: formatCountDelta(current.newCustomers, previous.newCustomers),
      icon: UserRoundPlus,
      href: "/customers",
    },
  ];
}

function buildCashflowCards(
  current: DashboardSummaryMetrics,
  previous: DashboardSummaryMetrics,
  cashflowCurrent: { income: number; expense: number; net: number },
  cashflowPrevious: { income: number; expense: number; net: number },
): StatCardData[] {
  return [
    {
      title: "Tiền vào",
      value: formatCurrency(current.paidRevenue),
      delta: formatPercentDelta(current.paidRevenue, previous.paidRevenue),
      icon: CircleDollarSign,
      href: "/cashflow",
    },
    {
      title: "Tổng chi",
      value: formatCurrency(cashflowCurrent.expense),
      delta: formatPercentDelta(cashflowCurrent.expense, cashflowPrevious.expense),
      icon: Package2,
      href: "/cashflow",
    },
    {
      title: "Dòng tiền thuần",
      value: formatCurrency(cashflowCurrent.net),
      delta: formatPercentDelta(cashflowCurrent.net, cashflowPrevious.net),
      icon: ReceiptText,
      href: "/cashflow",
    },
    {
      title: "Đang xử lý",
      value: formatInteger(current.pendingPaymentCount),
      delta: formatCountDelta(current.pendingPaymentCount, previous.pendingPaymentCount),
      icon: Truck,
      href: "/orders?paymentStatus=pending",
    },
    {
      title: "Hoàn / huỷ",
      value: formatCurrency(current.refundAmount),
      delta: formatPercentDelta(current.refundAmount, previous.refundAmount),
      icon: UserRoundPlus,
      href: "/orders?paymentStatus=refunded",
    },
  ];
}

function buildCustomerCards(
  current: DashboardSummaryMetrics,
  previous: DashboardSummaryMetrics,
): StatCardData[] {
  return [
    {
      title: "Khách mới",
      value: formatInteger(current.newCustomers),
      delta: formatCountDelta(current.newCustomers, previous.newCustomers),
      icon: UserRoundPlus,
      href: "/customers",
    },
    {
      title: "Khách hoạt động",
      value: formatInteger(current.activeCustomers),
      delta: formatCountDelta(current.activeCustomers, previous.activeCustomers),
      icon: CircleDollarSign,
      href: "/customers",
    },
    {
      title: "Khách quay lại",
      value: formatInteger(current.repeatCustomers),
      delta: formatCountDelta(current.repeatCustomers, previous.repeatCustomers),
      icon: ReceiptText,
      href: "/customers",
    },
    {
      title: "Chi tiêu TB",
      value: formatCurrency(current.averageCustomerSpend),
      delta: formatPercentDelta(current.averageCustomerSpend, previous.averageCustomerSpend),
      icon: Package2,
      href: "/customers",
    },
    {
      title: "Tổng đơn",
      value: formatInteger(current.orderCount),
      delta: formatCountDelta(current.orderCount, previous.orderCount),
      icon: Truck,
      href: "/orders",
    },
  ];
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function DashboardPage() {
  const navigate = useNavigate();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const [focus, setFocus] = useState<DashboardFocus>("sales");
  const [period, setPeriod] = useState<PeriodPreset>("month");
  const [chartMetric, setChartMetric] = useState<ChartMetric>("revenue");
  const windowRange = useMemo(() => buildWindowRange(period), [period]);
  const { data: activeOrganization } = authClient.useActiveOrganization();
  const canViewDashboard =
    can("order", "view") &&
    can("customer", "view") &&
    can("product", "view") &&
    can("cashflow", "view");

  useEffect(() => {
    setChartMetric(CHART_OPTIONS[focus][0].key);
  }, [focus]);

  const fromIso = windowRange.displayStart.toISOString();
  const toIso = windowRange.activeEnd.toISOString();
  const displayEndIso = windowRange.displayEnd.toISOString();
  const previousFromIso = windowRange.previousStart.toISOString();
  const previousToIso = windowRange.previousEnd.toISOString();

  const summaryQuery = useQuery({
    queryKey: ["dashboard-summary", context?.organizationId, fromIso, toIso, previousFromIso, previousToIso],
    queryFn: () =>
      getDashboardSummary(context!, {
        from: fromIso,
        to: toIso,
        previousFrom: previousFromIso,
        previousTo: previousToIso,
      }),
    enabled: Boolean(context && canViewDashboard),
  });

  const chartQuery = useQuery({
    queryKey: ["dashboard-chart", context?.organizationId, fromIso, displayEndIso],
    queryFn: () =>
      getDashboardChart(context!, {
        from: fromIso,
        to: displayEndIso,
      }),
    enabled: Boolean(context && canViewDashboard),
  });

  const topCustomersQuery = useQuery({
    queryKey: ["dashboard-top-customers", context?.organizationId, fromIso, toIso],
    queryFn: () =>
      getDashboardTopCustomers(context!, { from: fromIso, to: toIso }),
    enabled: Boolean(context && canViewDashboard),
  });

  const topProductsQuery = useQuery({
    queryKey: ["dashboard-top-products", context?.organizationId, fromIso, toIso],
    queryFn: () =>
      getDashboardTopProducts(context!, { from: fromIso, to: toIso }),
    enabled: Boolean(context && canViewDashboard),
  });

  const chartRows = useMemo(() => {
    if (!chartQuery.data) return [];
    return chartQuery.data.map((row: DashboardChartRow) => ({
      ...row,
      label: formatShortDate(new Date(row.date + "T00:00:00")),
    }));
  }, [chartQuery.data]);

  if (isPending || accessPending) {
    return <DashboardSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Thiếu ngữ cảnh không gian làm việc"
        message="Vui lòng chọn tổ chức trước khi xem tổng quan."
        className="mt-4"
      />
    );
  }

  if (!canViewDashboard) {
    return (
      <StatePanel
        tone="danger"
        title="Không có quyền xem tổng quan"
        message="Tổng quan cần quyền xem đơn hàng, khách hàng, sản phẩm và dòng tiền để tổng hợp dữ liệu."
        className="mt-4"
      />
    );
  }

  if (
    summaryQuery.isLoading ||
    chartQuery.isLoading ||
    topCustomersQuery.isLoading ||
    topProductsQuery.isLoading
  ) {
    return <DashboardSkeleton />;
  }

  const hasError =
    summaryQuery.isError ||
    chartQuery.isError ||
    topCustomersQuery.isError ||
    topProductsQuery.isError;

  const emptyMetrics: DashboardSummaryMetrics = {
    revenue: 0,
    orderCount: 0,
    unitsSold: 0,
    newCustomers: 0,
    processingOrders: 0,
    paidRevenue: 0,
    refundAmount: 0,
    pendingPaymentCount: 0,
    activeCustomers: 0,
    repeatCustomers: 0,
    averageCustomerSpend: 0,
  };
  const emptyCashflow = { income: 0, expense: 0, net: 0 };

  const current = summaryQuery.data?.current ?? emptyMetrics;
  const previous = summaryQuery.data?.previous ?? emptyMetrics;
  const cashflowCurrent = summaryQuery.data?.cashflow.current ?? emptyCashflow;
  const cashflowPrevious = summaryQuery.data?.cashflow.previous ?? emptyCashflow;

  const topSpenders: DashboardTopCustomer[] = topCustomersQuery.data ?? [];
  const topProducts: DashboardTopProduct[] = topProductsQuery.data ?? [];

  const chartOptions = CHART_OPTIONS[focus];
  const activeChartOption = chartOptions.find((option) => option.key === chartMetric) ?? chartOptions[0];
  const isChartEmpty = chartRows.every((row: Record<string, number | string>) => row[activeChartOption.key] === 0);

  let summaryCards: StatCardData[];
  if (focus === "sales") {
    summaryCards = buildSalesCards(current, previous);
  } else if (focus === "cashflow") {
    summaryCards = buildCashflowCards(current, previous, cashflowCurrent, cashflowPrevious);
  } else {
    summaryCards = buildCustomerCards(current, previous);
  }

  return (
    <div className="space-y-4 py-4">
      {hasError ? (
        <StatePanel
          tone="danger"
          title="Một vài widget trên dashboard không tải được"
          message="Trevo vẫn giữ layout dashboard mới, nhưng một số nguồn dữ liệu đang không phản hồi."
        />
      ) : null}

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Tổng quan</h1>
          <Button variant="outline" size="sm" className="gap-2" asChild>
            <Link to="/report/revenue">
              <FileText className="size-4" />
              In báo cáo
            </Link>
          </Button>
        </div>

        <div className="flex flex-col gap-3 xl:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedGroup
              options={FOCUS_OPTIONS}
              value={focus}
              onChange={(value) => setFocus(value as DashboardFocus)}
            />
            <SegmentedGroup
              options={PERIOD_OPTIONS}
              value={period}
              onChange={(value) => setPeriod(value as PeriodPreset)}
            />
          </div>

          <div className="flex h-10 min-w-[280px] items-center gap-2 rounded-xl border border-border bg-background px-3 text-sm text-foreground xl:min-w-[300px]">
            <CalendarDays className="size-4 text-muted-foreground" />
            <span>
              {formatDateLabel(windowRange.displayStart)} - {formatDateLabel(windowRange.displayEnd)}
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {summaryCards.map((card) => (
          <SummaryCard
            key={card.title}
            title={card.title}
            value={card.value}
            delta={card.delta}
            icon={card.icon}
            onClick={card.href ? () => navigate(card.href!) : undefined}
          />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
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
                {chartOptions.map((option) => (
                  <Button
                    key={option.key}
                    variant={chartMetric === option.key ? "secondary" : "ghost"}
                    size="sm"
                    className={cn(
                      "rounded-xl px-4",
                      chartMetric === option.key && "border border-border bg-muted shadow-none",
                    )}
                    onClick={() => setChartMetric(option.key)}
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
                  <AreaChart data={chartRows} margin={{ left: -18, right: 10, top: 12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="dashboard-active-gradient" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="5%" stopColor={activeChartOption.color} stopOpacity={0.2} />
                        <stop offset="95%" stopColor={activeChartOption.color} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={22} />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(value) =>
                        activeChartOption.formatter === formatCurrency
                          ? formatAxisCurrency(Number(value))
                          : formatInteger(Number(value))
                      }
                    />
                    <Tooltip
                      formatter={(value: number) => [
                        activeChartOption.formatter(value),
                        activeChartOption.label,
                      ]}
                      labelFormatter={(label) => `Ngày ${label}`}
                    />
                    <Area
                      type="monotone"
                      dataKey={activeChartOption.key}
                      stroke={activeChartOption.color}
                      fill="url(#dashboard-active-gradient)"
                      strokeWidth={2.5}
                    />
                    <Line
                      type="monotone"
                      dataKey={activeChartOption.key}
                      stroke={activeChartOption.color}
                      dot={false}
                      strokeWidth={2.5}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-5 border-t border-border pt-4 text-sm">
              {chartOptions.map((option) => (
                <div key={option.key} className="flex items-center gap-2 text-muted-foreground">
                  <span
                    className="size-3 rounded-[4px]"
                    style={{ backgroundColor: option.color }}
                  />
                  <span>{option.label}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4">
          <Card className="border-border shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-lg">Khách chi tiêu cao</CardTitle>
              <CardDescription className="text-sm">
                Top 5 khách hàng theo doanh thu
              </CardDescription>
            </CardHeader>
            <CardContent>
              {topSpenders.length === 0 ? (
                <EmptyState
                  icon={UserRoundPlus}
                  title="Chưa có khách chi tiêu cao"
                  description="Bảng này sẽ hiển thị ngay khi có đơn hàng thành công trong kỳ đã chọn."
                  className="min-h-[180px]"
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Khách hàng</TableHead>
                      <TableHead className="text-right">Chi tiêu</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topSpenders.map((row) => (
                      <TableRow
                        key={row.key}
                        className="cursor-pointer transition-colors hover:bg-muted/30"
                        onClick={() => navigate(`/customers/${row.key}`)}
                      >
                        <TableCell className="font-medium underline-offset-2">{row.name}</TableCell>
                        <TableCell className="text-right">{formatCurrency(row.revenue)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card className="border-border shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-lg">Sản phẩm bán chạy</CardTitle>
              <CardDescription className="text-sm">
                Top 5 sản phẩm theo số lượng bán
              </CardDescription>
            </CardHeader>
            <CardContent>
              {topProducts.length === 0 ? (
                <EmptyState
                  icon={Package2}
                  title="Chưa có sản phẩm bán chạy"
                  description="Bảng này sẽ hiển thị khi Trevo có đủ dữ liệu bán hàng để xếp hạng sản phẩm."
                  className="min-h-[180px]"
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Sản phẩm</TableHead>
                      <TableHead className="text-right">Đã bán</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topProducts.map((row) => (
                      <TableRow key={row.key}>
                        <TableCell className="font-medium">{row.name}</TableCell>
                        <TableCell className="text-right">{formatInteger(row.quantity)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Badge variant="outline" className="rounded-full px-3 py-1">
          {activeOrganization?.name ?? "Tổ chức hiện tại"}
        </Badge>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function SummaryCard({
  title,
  value,
  delta,
  icon: Icon,
  onClick,
}: {
  title: string;
  value: string;
  delta: string;
  icon: typeof CircleDollarSign;
  onClick?: () => void;
}) {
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

function SegmentedGroup({
  options,
  value,
  onChange,
}: {
  options: Array<{ key: string; label: string }>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background p-1">
      {options.map((option) => (
        <Button
          key={option.key}
          variant={value === option.key ? "secondary" : "ghost"}
          size="sm"
          className={cn(
            "rounded-lg px-4",
            value === option.key && "border border-border bg-muted shadow-none",
          )}
          onClick={() => onChange(option.key)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  );
}

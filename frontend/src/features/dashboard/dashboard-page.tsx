import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, FileText, Package2, UserRoundPlus } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { StatePanel } from "@/components/state-panel";
import { Button } from "@/components/ui/button";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  getDashboardChart,
  getDashboardSummary,
  getDashboardTopCustomers,
  getDashboardTopProducts,
  getDashboardStockRisk,
} from "@/lib/api-client";
import type { DashboardTopCustomer, DashboardTopProduct, DashboardStockRisk } from "@/lib/api-client";
import { formatCurrency } from "@/lib/order-ui";
import { DashboardChartCard } from "./components/dashboard-chart-card";
import { DashboardDateRangePicker } from "./components/dashboard-date-range-picker";
import { DashboardRankingCard } from "./components/dashboard-ranking-card";
import { DashboardStockRiskCard } from "./components/dashboard-stock-risk-card";
import { DashboardSkeleton } from "./components/dashboard-skeleton";
import { SegmentedGroup } from "./components/segmented-group";
import { SummaryCard } from "./components/summary-card";
import type { ChartMetric, DashboardChartPoint, PeriodPreset } from "./types";
import {
  buildCustomRange,
  buildFinancialAnalyticsCards,
  buildWindowRange,
  CHART_OPTIONS,
  DASHBOARD_EMPTY_CASHFLOW,
  DASHBOARD_EMPTY_METRICS,
  formatDateLabel,
  formatInteger,
  formatShortDate,
  PERIOD_OPTIONS,
} from "./utils";

function formatDateParam(date: Date) {
  return date.toISOString().slice(0, 10);
}

function parseDateParam(value: string | null) {
  if (!value) {
    return null;
  }

  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function resolveDashboardRangeParams(searchParams: URLSearchParams) {
  const from = parseDateParam(searchParams.get("from"));
  const to = parseDateParam(searchParams.get("to"));

  if (from && to) {
    return {
      period: "month" as PeriodPreset,
      customRange: { from, to },
    };
  }

  switch (searchParams.get("range")) {
    case "today":
      return { period: "today" as PeriodPreset, customRange: null };
    case "this_week":
      return { period: "week" as PeriodPreset, customRange: null };
    case "this_month":
      return { period: "month" as PeriodPreset, customRange: null };
    case "this_quarter":
      return { period: "quarter" as PeriodPreset, customRange: null };
    case "this_year":
      return { period: "year" as PeriodPreset, customRange: null };
    case "last_30_days": {
      const toDate = new Date();
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - 29);
      return {
        period: "month" as PeriodPreset,
        customRange: { from: fromDate, to: toDate },
      };
    }
    default:
      return { period: "month" as PeriodPreset, customRange: null };
  }
}

function mapPeriodToRouteRange(period: PeriodPreset) {
  switch (period) {
    case "today":
      return "today";
    case "week":
      return "this_week";
    case "month":
      return "this_month";
    case "quarter":
      return "this_quarter";
    case "year":
      return "this_year";
    default:
      return "this_month";
  }
}

export function DashboardFeaturePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchKey = searchParams.toString();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const initialRange = useMemo(
    () => resolveDashboardRangeParams(searchParams),
    [searchKey],
  );
  const [period, setPeriod] = useState<PeriodPreset>(initialRange.period);
  const [salesMetric, setSalesMetric] = useState<ChartMetric>("revenue");
  const [cashflowMetric, setCashflowMetric] = useState<ChartMetric>("cashNet");
  // customRange: khoảng ngày tuỳ chỉnh — khi set sẽ ghi đè preset
  const [customRange, setCustomRange] = useState<{ from: Date; to: Date } | null>(
    initialRange.customRange,
  );
  const windowRange = useMemo(
    () => customRange ? buildCustomRange(customRange.from, customRange.to) : buildWindowRange(period),
    [period, customRange]
  );
  const canViewDashboard =
    can("order", "view") &&
    can("customer", "view") &&
    can("product", "view") &&
    can("cashflow", "view");

  const fromIso = windowRange.displayStart.toISOString();
  const toIso = windowRange.activeEnd.toISOString();
  const displayEndIso = windowRange.displayEnd.toISOString();
  const previousFromIso = windowRange.previousStart.toISOString();
  const previousToIso = windowRange.previousEnd.toISOString();
  const previousDisplayEndIso = windowRange.previousDisplayEnd.toISOString();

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

  const previousChartQuery = useQuery({
    queryKey: ["dashboard-chart-previous", context?.organizationId, previousFromIso, previousDisplayEndIso],
    queryFn: () =>
      getDashboardChart(context!, {
        from: previousFromIso,
        to: previousDisplayEndIso,
      }),
    enabled: Boolean(context && canViewDashboard),
  });

  const topCustomersQuery = useQuery({
    queryKey: ["dashboard-top-customers", context?.organizationId, fromIso, toIso],
    queryFn: () => getDashboardTopCustomers(context!, { from: fromIso, to: toIso }),
    enabled: Boolean(context && canViewDashboard),
  });

  const topProductsQuery = useQuery({
    queryKey: ["dashboard-top-products", context?.organizationId, fromIso, toIso],
    queryFn: () => getDashboardTopProducts(context!, { from: fromIso, to: toIso }),
    enabled: Boolean(context && canViewDashboard),
  });

  const stockRiskQuery = useQuery({
    queryKey: ["dashboard-stock-risk", context?.organizationId],
    queryFn: () => getDashboardStockRisk(context!),
    enabled: Boolean(context && canViewDashboard),
  });

  const chartRows = useMemo<DashboardChartPoint[]>(() => {
    if (!chartQuery.data) {
      return [];
    }
    return chartQuery.data.map((row, idx) => {
      const prevRow = previousChartQuery.data?.[idx];
      return {
        ...row,
        label: formatShortDate(new Date(`${row.date}T00:00:00`)),
        previousRevenue: prevRow?.revenue ?? 0,
        previousProfit: prevRow?.profit ?? 0,
        previousOrders: prevRow?.orders ?? 0,
        previousNewCustomers: prevRow?.newCustomers ?? 0,
        previousCashIn: prevRow?.cashIn ?? 0,
        previousCashOut: prevRow?.cashOut ?? 0,
        previousCashNet: prevRow?.cashNet ?? 0,
        previousBuyers: prevRow?.buyers ?? 0,
      };
    });
  }, [chartQuery.data, previousChartQuery.data]);

  useEffect(() => {
    const nextRange = resolveDashboardRangeParams(searchParams);
    setPeriod(nextRange.period);
    setCustomRange(nextRange.customRange);
  }, [searchKey]);

  function updateDashboardSearch(next: {
    period?: PeriodPreset;
    customRange?: { from: Date; to: Date } | null;
  }) {
    const params = new URLSearchParams(searchParams);

    if (next.customRange) {
      params.set("range", "custom");
      params.set("from", formatDateParam(next.customRange.from));
      params.set("to", formatDateParam(next.customRange.to));
    } else if (next.period) {
      params.set("range", mapPeriodToRouteRange(next.period));
      params.delete("from");
      params.delete("to");
    } else {
      params.delete("range");
      params.delete("from");
      params.delete("to");
    }

    setSearchParams(params, { replace: true });
  }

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
    previousChartQuery.isLoading ||
    topCustomersQuery.isLoading ||
    topProductsQuery.isLoading ||
    stockRiskQuery.isLoading
  ) {
    return <DashboardSkeleton />;
  }

  const hasError =
    summaryQuery.isError ||
    chartQuery.isError ||
    previousChartQuery.isError ||
    topCustomersQuery.isError ||
    topProductsQuery.isError ||
    stockRiskQuery.isError;

  const current = summaryQuery.data?.current ?? DASHBOARD_EMPTY_METRICS;
  const previous = summaryQuery.data?.previous ?? DASHBOARD_EMPTY_METRICS;
  const cashflowCurrent = summaryQuery.data?.cashflow.current ?? DASHBOARD_EMPTY_CASHFLOW;
  const cashflowPrevious = summaryQuery.data?.cashflow.previous ?? DASHBOARD_EMPTY_CASHFLOW;

  const topSpenders: DashboardTopCustomer[] = topCustomersQuery.data ?? [];
  const topProducts: DashboardTopProduct[] = topProductsQuery.data ?? [];
  const stockRisks: DashboardStockRisk[] = stockRiskQuery.data ?? [];

  const summaryCards = buildFinancialAnalyticsCards(current, previous, cashflowCurrent, cashflowPrevious);

  return (
    <div className="space-y-4 py-4">
      {hasError ? (
        <StatePanel
          tone="danger"
          title="Một vài widget trên dashboard không tải được"
          message="Trevo vẫn giữ layout dashboard mới, nhưng một số nguồn dữ liệu đang không phản hồi."
        />
      ) : null}

      {/* Header Section */}
      <div className="flex flex-col gap-4 border-b border-border/80 pb-4">
        {/* Row 1: Title */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Tổng quan</h1>
            <Button variant="outline" size="sm" className="gap-2 rounded-xl" asChild>
              <Link to="/report/revenue">
                <FileText className="size-4" />
                In báo cáo
              </Link>
            </Button>
          </div>
        </div>

        {/* Row 2: Date indicator & Period selectors */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex h-10 items-center gap-2 rounded-xl border border-border bg-muted/40 px-3.5 text-sm font-medium text-foreground">
            <CalendarDays className="size-4 text-muted-foreground" />
            <span>
              {formatDateLabel(windowRange.displayStart)} - {formatDateLabel(windowRange.displayEnd)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SegmentedGroup
              options={PERIOD_OPTIONS}
              value={customRange ? "" : period}
              onChange={(value) => {
                const nextPeriod = value as PeriodPreset;
                setCustomRange(null);
                setPeriod(nextPeriod);
                updateDashboardSearch({ period: nextPeriod, customRange: null });
              }}
            />
            <DashboardDateRangePicker
              value={customRange}
              onChange={(nextRange) => {
                setCustomRange(nextRange);
                if (nextRange) {
                  updateDashboardSearch({ customRange: nextRange });
                  return;
                }

                updateDashboardSearch({ period });
              }}
            />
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
        <div className="space-y-4">
          <DashboardChartCard
            rows={chartRows}
            options={CHART_OPTIONS.sales}
            metric={salesMetric}
            onMetricChange={setSalesMetric}
          />
          <DashboardChartCard
            rows={chartRows}
            options={CHART_OPTIONS.cashflow}
            metric={cashflowMetric}
            onMetricChange={setCashflowMetric}
          />
        </div>

        <div className="grid gap-4">
          <DashboardStockRiskCard
            rows={stockRisks}
            onRowClick={() => navigate("/products")}
          />

          <DashboardRankingCard
            title="Khách chi tiêu cao"
            description="Top 5 khách hàng theo doanh thu"
            emptyTitle="Chưa có khách chi tiêu cao"
            emptyDescription="Bảng này sẽ hiển thị ngay khi có đơn hàng thành công trong kỳ đã chọn."
            emptyIcon={UserRoundPlus}
            valueLabel="Chi tiêu"
            rows={topSpenders.map((row) => ({
              key: row.key,
              name: row.name,
              value: formatCurrency(row.revenue),
              numericValue: row.revenue,
            }))}
            onRowClick={(customerId) => navigate(`/customers/${customerId}`)}
          />

          <DashboardRankingCard
            title="Sản phẩm bán chạy"
            description="Top 5 sản phẩm theo số lượng bán"
            emptyTitle="Chưa có sản phẩm bán chạy"
            emptyDescription="Bảng này sẽ hiển thị khi Trevo có đủ dữ liệu bán hàng để xếp hạng sản phẩm."
            emptyIcon={Package2}
            valueLabel="Đã bán"
            rows={topProducts.map((row) => ({
              key: row.key,
              name: row.name,
              value: formatInteger(row.quantity),
              numericValue: row.quantity,
            }))}
          />
        </div>
      </div>

    </div>
  );
}

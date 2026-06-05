import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, FileText, Package2, UserRoundPlus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { StatePanel } from "@/components/state-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import { authClient } from "@/lib/auth-client";
import {
  getDashboardChart,
  getDashboardSummary,
  getDashboardTopCustomers,
  getDashboardTopProducts,
} from "@/lib/api-client";
import type { DashboardTopCustomer, DashboardTopProduct } from "@/lib/api-client";
import { formatCurrency } from "@/lib/order-ui";
import { DashboardChartCard } from "./components/dashboard-chart-card";
import { DashboardRankingCard } from "./components/dashboard-ranking-card";
import { DashboardSkeleton } from "./components/dashboard-skeleton";
import { SegmentedGroup } from "./components/segmented-group";
import { SummaryCard } from "./components/summary-card";
import type { ChartMetric, DashboardFocus, DashboardChartPoint, PeriodPreset, StatCardData } from "./types";
import {
  buildCashflowCards,
  buildCustomerCards,
  buildSalesCards,
  buildWindowRange,
  CHART_OPTIONS,
  DASHBOARD_EMPTY_CASHFLOW,
  DASHBOARD_EMPTY_METRICS,
  FOCUS_OPTIONS,
  formatDateLabel,
  formatInteger,
  formatShortDate,
  PERIOD_OPTIONS,
} from "./utils";

export function DashboardFeaturePage() {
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
    topProductsQuery.isLoading
  ) {
    return <DashboardSkeleton />;
  }

  const hasError =
    summaryQuery.isError ||
    chartQuery.isError ||
    previousChartQuery.isError ||
    topCustomersQuery.isError ||
    topProductsQuery.isError;

  const current = summaryQuery.data?.current ?? DASHBOARD_EMPTY_METRICS;
  const previous = summaryQuery.data?.previous ?? DASHBOARD_EMPTY_METRICS;
  const cashflowCurrent = summaryQuery.data?.cashflow.current ?? DASHBOARD_EMPTY_CASHFLOW;
  const cashflowPrevious = summaryQuery.data?.cashflow.previous ?? DASHBOARD_EMPTY_CASHFLOW;

  const topSpenders: DashboardTopCustomer[] = topCustomersQuery.data ?? [];
  const topProducts: DashboardTopProduct[] = topProductsQuery.data ?? [];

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

      {/* Header Section */}
      <div className="flex flex-col gap-4 border-b border-border/80 pb-4">
        {/* Row 1: Title & Focus selectors */}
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

          <SegmentedGroup
            options={FOCUS_OPTIONS}
            value={focus}
            onChange={(value) => setFocus(value as DashboardFocus)}
          />
        </div>

        {/* Row 2: Date indicator & Period selectors */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex h-10 items-center gap-2 rounded-xl border border-border bg-muted/40 px-3.5 text-sm font-medium text-foreground">
            <CalendarDays className="size-4 text-muted-foreground" />
            <span>
              {formatDateLabel(windowRange.displayStart)} - {formatDateLabel(windowRange.displayEnd)}
            </span>
          </div>

          <SegmentedGroup
            options={PERIOD_OPTIONS}
            value={period}
            onChange={(value) => setPeriod(value as PeriodPreset)}
          />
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
        <DashboardChartCard
          rows={chartRows}
          options={CHART_OPTIONS[focus]}
          metric={chartMetric}
          onMetricChange={setChartMetric}
        />

        <div className="grid gap-4">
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

      <div className="flex items-center gap-2">
        <Badge variant="outline" className="rounded-full px-3 py-1">
          {activeOrganization?.name ?? "Tổ chức hiện tại"}
        </Badge>
      </div>
    </div>
  );
}

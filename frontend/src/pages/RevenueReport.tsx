import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useApiContext } from "@/hooks/use-api-context";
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
import { parseOrganizationMetadata } from "@/lib/system-metadata";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type PeriodPreset = "today" | "week" | "month" | "quarter" | "year";

type WorkspaceOrg = {
  id: string;
  name: string;
  slug?: string | null;
  logo?: string | null;
  metadata?: unknown;
};

// ---------------------------------------------------------------------------
// Date helpers (shared logic with Dashboard)
// ---------------------------------------------------------------------------

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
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
  const m = date.getMonth();
  return new Date(date.getFullYear(), Math.floor(m / 3) * 3, 1);
}

function endOfQuarter(date: Date) {
  const m = date.getMonth();
  return endOfDay(
    new Date(date.getFullYear(), Math.floor(m / 3) * 3 + 3, 0),
  );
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
    const s = startOfDay(now);
    const e = endOfDay(now);
    const ps = addDays(s, -1);
    return { displayStart: s, displayEnd: e, activeEnd: safeNow, previousStart: ps, previousEnd: addMilliseconds(ps, safeNow.getTime() - s.getTime()) };
  }
  if (preset === "week") {
    const s = startOfWeek(now);
    const e = endOfDay(addDays(s, 6));
    const ps = addDays(s, -7);
    return { displayStart: s, displayEnd: e, activeEnd: safeNow, previousStart: ps, previousEnd: addMilliseconds(ps, safeNow.getTime() - s.getTime()) };
  }
  if (preset === "month") {
    const s = startOfMonth(now);
    const e = endOfMonth(now);
    const ps = startOfMonth(addDays(s, -1));
    return { displayStart: s, displayEnd: e, activeEnd: safeNow, previousStart: ps, previousEnd: addMilliseconds(ps, safeNow.getTime() - s.getTime()) };
  }
  if (preset === "quarter") {
    const s = startOfQuarter(now);
    const e = endOfQuarter(now);
    const ps = startOfQuarter(addDays(s, -1));
    return { displayStart: s, displayEnd: e, activeEnd: safeNow, previousStart: ps, previousEnd: addMilliseconds(ps, safeNow.getTime() - s.getTime()) };
  }
  const s = startOfYear(now);
  const e = endOfYear(now);
  const ps = startOfYear(addDays(s, -1));
  return { displayStart: s, displayEnd: e, activeEnd: safeNow, previousStart: ps, previousEnd: addMilliseconds(ps, safeNow.getTime() - s.getTime()) };
}

// ---------------------------------------------------------------------------
// Format helpers
// ---------------------------------------------------------------------------

function formatInteger(value: number) {
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(value);
}

function formatDateLabel(date: Date) {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatPercentDelta(current: number, previous: number) {
  if (previous <= 0) return "0.0%";
  const delta = ((current - previous) / previous) * 100;
  const prefix = delta > 0 ? "+" : "";
  return `${prefix}${delta.toFixed(1)}%`;
}

function formatCountDelta(current: number, previous: number) {
  const delta = current - previous;
  if (delta === 0) return "0";
  const prefix = delta > 0 ? "+" : "";
  return `${prefix}${formatInteger(delta)}`;
}

const PERIOD_LABELS: Record<PeriodPreset, string> = {
  today: "Hôm nay",
  week: "Tuần này",
  month: "Tháng này",
  quarter: "Quý này",
  year: "Năm này",
};

// ---------------------------------------------------------------------------
// Skeleton
// ---------------------------------------------------------------------------

function ReportSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-8">
      <Skeleton className="h-12 w-60" />
      <Skeleton className="h-[720px] w-full rounded-lg" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function RevenueReportPage() {
  const { context, isPending } = useApiContext();
  const { data: activeOrg } = authClient.useActiveOrganization();
  const workspaceOrg = activeOrg as WorkspaceOrg | undefined;
  const orgMeta = parseOrganizationMetadata(workspaceOrg?.metadata);
  const [period, setPeriod] = useState<PeriodPreset>("month");

  const windowRange = useMemo(() => buildWindowRange(period), [period]);
  const fromIso = windowRange.displayStart.toISOString();
  const toIso = windowRange.activeEnd.toISOString();
  const displayEndIso = windowRange.displayEnd.toISOString();
  const prevFromIso = windowRange.previousStart.toISOString();
  const prevToIso = windowRange.previousEnd.toISOString();

  const summaryQ = useQuery({
    queryKey: ["report-summary", context?.organizationId, fromIso, toIso, prevFromIso, prevToIso],
    queryFn: () =>
      getDashboardSummary(context!, {
        from: fromIso,
        to: toIso,
        previousFrom: prevFromIso,
        previousTo: prevToIso,
      }),
    enabled: Boolean(context),
  });

  const chartQ = useQuery({
    queryKey: ["report-chart", context?.organizationId, fromIso, displayEndIso],
    queryFn: () => getDashboardChart(context!, { from: fromIso, to: displayEndIso }),
    enabled: Boolean(context),
  });

  const topCustomersQ = useQuery({
    queryKey: ["report-top-customers", context?.organizationId, fromIso, toIso],
    queryFn: () => getDashboardTopCustomers(context!, { from: fromIso, to: toIso }),
    enabled: Boolean(context),
  });

  const topProductsQ = useQuery({
    queryKey: ["report-top-products", context?.organizationId, fromIso, toIso],
    queryFn: () => getDashboardTopProducts(context!, { from: fromIso, to: toIso }),
    enabled: Boolean(context),
  });

  if (isPending || summaryQ.isLoading || chartQ.isLoading || topCustomersQ.isLoading || topProductsQ.isLoading) {
    return <ReportSkeleton />;
  }

  const emptyMetrics: DashboardSummaryMetrics = {
    revenue: 0, orderCount: 0, unitsSold: 0, newCustomers: 0,
    processingOrders: 0, paidRevenue: 0, refundAmount: 0,
    pendingPaymentCount: 0, activeCustomers: 0, repeatCustomers: 0,
    averageCustomerSpend: 0,
  };
  const emptyCashflow = { income: 0, expense: 0, net: 0 };

  const current = summaryQ.data?.current ?? emptyMetrics;
  const previous = summaryQ.data?.previous ?? emptyMetrics;
  const cashCurrent = summaryQ.data?.cashflow.current ?? emptyCashflow;
  const cashPrevious = summaryQ.data?.cashflow.previous ?? emptyCashflow;
  const chartRows: DashboardChartRow[] = chartQ.data ?? [];
  const topCustomers: DashboardTopCustomer[] = topCustomersQ.data ?? [];
  const topProducts: DashboardTopProduct[] = topProductsQ.data ?? [];

  const orgName = orgMeta.legalName || workspaceOrg?.name || "Doanh nghiep";
  const printedAt = new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());

  // Compute daily mini-table (last 10 days or all if fewer)
  const dailyRows = chartRows.slice(-10).map((row) => ({
    date: new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit" }).format(
      new Date(row.date + "T00:00:00"),
    ),
    revenue: row.revenue,
    profit: row.profit,
    orders: row.orders,
    newCustomers: row.newCustomers,
    cashIn: row.cashIn,
    cashOut: row.cashOut,
  }));

  return (
    <div className="min-h-screen bg-white">
      {/* ---- Screen-only toolbar ---- */}
      <div className="sticky top-0 z-50 flex items-center justify-between border-b bg-white/95 px-4 py-3 backdrop-blur print:hidden">
        <Link to="/" className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900">
          <ArrowLeft className="size-4" />
          Quay lại tổng quan
        </Link>

        <div className="flex items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as PeriodPreset)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {(Object.keys(PERIOD_LABELS) as PeriodPreset[]).map((key) => (
              <option key={key} value={key}>
                {PERIOD_LABELS[key]}
              </option>
            ))}
          </select>

          <Button
            onClick={() => window.print()}
            className="gap-2 bg-gray-900 text-white hover:bg-gray-800"
          >
            <Printer className="size-4" />
            In / Luu PDF
          </Button>
        </div>
      </div>

      {/* ---- Printable content ---- */}
      <div className="revenue-report mx-auto max-w-[210mm] px-6 py-8 font-[family-name:var(--font-body,'Space_Grotesk',sans-serif)] text-gray-900">

        {/* == Header == */}
        <header className="mb-8 border-b-2 border-gray-900 pb-6">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{orgName}</h1>
              {orgMeta.address && (
                <p className="mt-1 text-sm text-gray-600">{orgMeta.address}</p>
              )}
              <div className="mt-1 flex flex-wrap gap-x-4 text-sm text-gray-600">
                {orgMeta.phone && <span>DT: {orgMeta.phone}</span>}
                {orgMeta.email && <span>Email: {orgMeta.email}</span>}
                {orgMeta.taxId && <span>MST: {orgMeta.taxId}</span>}
              </div>
            </div>
            {workspaceOrg?.logo && (
              <img
                src={workspaceOrg.logo}
                alt="Logo"
                className="h-16 w-auto object-contain"
              />
            )}
          </div>

          <div className="mt-6 text-center">
            <h2 className="text-xl font-bold uppercase tracking-wide">
              Bao cao doanh thu
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Ky: {PERIOD_LABELS[period]} &mdash;{" "}
              {formatDateLabel(windowRange.displayStart)} den{" "}
              {formatDateLabel(windowRange.displayEnd)}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Xuat luc: {printedAt}
            </p>
          </div>
        </header>

        {/* == Section 1: Summary metrics == */}
        <section className="mb-8">
          <h3 className="mb-4 text-base font-bold uppercase tracking-wide border-b border-gray-300 pb-2">
            1. Tong hop kinh doanh
          </h3>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <MetricBox
              label="Tong doanh thu"
              value={formatCurrency(current.revenue)}
              delta={formatPercentDelta(current.revenue, previous.revenue)}
            />
            <MetricBox
              label="Da thanh toan"
              value={formatCurrency(current.paidRevenue)}
              delta={formatPercentDelta(current.paidRevenue, previous.paidRevenue)}
            />
            <MetricBox
              label="Tong don hang"
              value={formatInteger(current.orderCount)}
              delta={formatCountDelta(current.orderCount, previous.orderCount)}
            />
            <MetricBox
              label="San pham da ban"
              value={formatInteger(current.unitsSold)}
              delta={formatCountDelta(current.unitsSold, previous.unitsSold)}
            />
            <MetricBox
              label="Khach hang moi"
              value={formatInteger(current.newCustomers)}
              delta={formatCountDelta(current.newCustomers, previous.newCustomers)}
            />
            <MetricBox
              label="Don dang xu ly"
              value={formatInteger(current.processingOrders)}
              delta=""
            />
          </div>
        </section>

        {/* == Section 2: Cashflow summary == */}
        <section className="mb-8">
          <h3 className="mb-4 text-base font-bold uppercase tracking-wide border-b border-gray-300 pb-2">
            2. Dong tien
          </h3>

          <div className="grid grid-cols-3 gap-4">
            <MetricBox
              label="Tien vao"
              value={formatCurrency(cashCurrent.income)}
              delta={formatPercentDelta(cashCurrent.income, cashPrevious.income)}
            />
            <MetricBox
              label="Tien ra"
              value={formatCurrency(cashCurrent.expense)}
              delta={formatPercentDelta(cashCurrent.expense, cashPrevious.expense)}
            />
            <MetricBox
              label="Dong tien thuan"
              value={formatCurrency(cashCurrent.net)}
              delta={formatPercentDelta(cashCurrent.net, cashPrevious.net)}
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-4">
            <MetricBox
              label="Cho thanh toan"
              value={formatInteger(current.pendingPaymentCount)}
              delta={formatCountDelta(current.pendingPaymentCount, previous.pendingPaymentCount)}
            />
            <MetricBox
              label="Hoan / huy"
              value={formatCurrency(current.refundAmount)}
              delta={formatPercentDelta(current.refundAmount, previous.refundAmount)}
            />
          </div>
        </section>

        {/* == Section 3: Daily breakdown == */}
        {dailyRows.length > 0 && (
          <section className="mb-8">
            <h3 className="mb-4 text-base font-bold uppercase tracking-wide border-b border-gray-300 pb-2">
              3. Chi tiet theo ngay{dailyRows.length < chartRows.length ? ` (${dailyRows.length} ngay gan nhat)` : ""}
            </h3>

            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b-2 border-gray-900 text-left">
                  <th className="py-2 pr-3 font-semibold">Ngay</th>
                  <th className="py-2 pr-3 text-right font-semibold">Doanh thu</th>
                  <th className="py-2 pr-3 text-right font-semibold">Loi nhuan</th>
                  <th className="py-2 pr-3 text-right font-semibold">Don hang</th>
                  <th className="py-2 pr-3 text-right font-semibold">Khach moi</th>
                  <th className="py-2 pr-3 text-right font-semibold">Tien vao</th>
                  <th className="py-2 text-right font-semibold">Tien ra</th>
                </tr>
              </thead>
              <tbody>
                {dailyRows.map((row, i) => (
                  <tr key={row.date} className={i % 2 === 0 ? "bg-gray-50" : ""}>
                    <td className="py-1.5 pr-3 font-medium">{row.date}</td>
                    <td className="py-1.5 pr-3 text-right">{formatCurrency(row.revenue)}</td>
                    <td className="py-1.5 pr-3 text-right">{formatCurrency(row.profit)}</td>
                    <td className="py-1.5 pr-3 text-right">{formatInteger(row.orders)}</td>
                    <td className="py-1.5 pr-3 text-right">{formatInteger(row.newCustomers)}</td>
                    <td className="py-1.5 pr-3 text-right">{formatCurrency(row.cashIn)}</td>
                    <td className="py-1.5 text-right">{formatCurrency(row.cashOut)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-gray-900 font-bold">
                  <td className="py-2 pr-3">Tong</td>
                  <td className="py-2 pr-3 text-right">
                    {formatCurrency(dailyRows.reduce((s, r) => s + r.revenue, 0))}
                  </td>
                  <td className="py-2 pr-3 text-right">
                    {formatCurrency(dailyRows.reduce((s, r) => s + r.profit, 0))}
                  </td>
                  <td className="py-2 pr-3 text-right">
                    {formatInteger(dailyRows.reduce((s, r) => s + r.orders, 0))}
                  </td>
                  <td className="py-2 pr-3 text-right">
                    {formatInteger(dailyRows.reduce((s, r) => s + r.newCustomers, 0))}
                  </td>
                  <td className="py-2 pr-3 text-right">
                    {formatCurrency(dailyRows.reduce((s, r) => s + r.cashIn, 0))}
                  </td>
                  <td className="py-2 text-right">
                    {formatCurrency(dailyRows.reduce((s, r) => s + r.cashOut, 0))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </section>
        )}

        {/* == Section 4: Customer ranking == */}
        <section className="mb-8">
          <h3 className="mb-4 text-base font-bold uppercase tracking-wide border-b border-gray-300 pb-2">
            4. Khach hang chi tieu cao nhat
          </h3>

          {topCustomers.length === 0 ? (
            <p className="text-sm text-gray-500 italic">Chua co du lieu khach hang trong ky nay.</p>
          ) : (
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b-2 border-gray-900 text-left">
                  <th className="py-2 pr-3 font-semibold">#</th>
                  <th className="py-2 pr-3 font-semibold">Khach hang</th>
                  <th className="py-2 pr-3 text-right font-semibold">Doanh thu</th>
                  <th className="py-2 text-right font-semibold">So don</th>
                </tr>
              </thead>
              <tbody>
                {topCustomers.map((c, i) => (
                  <tr key={c.key} className={i % 2 === 0 ? "bg-gray-50" : ""}>
                    <td className="py-1.5 pr-3 font-medium">{i + 1}</td>
                    <td className="py-1.5 pr-3">{c.name}</td>
                    <td className="py-1.5 pr-3 text-right">{formatCurrency(c.revenue)}</td>
                    <td className="py-1.5 text-right">{formatInteger(c.orders)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* == Section 5: Product ranking == */}
        <section className="mb-8">
          <h3 className="mb-4 text-base font-bold uppercase tracking-wide border-b border-gray-300 pb-2">
            5. San pham ban chay nhat
          </h3>

          {topProducts.length === 0 ? (
            <p className="text-sm text-gray-500 italic">Chua co du lieu san pham trong ky nay.</p>
          ) : (
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b-2 border-gray-900 text-left">
                  <th className="py-2 pr-3 font-semibold">#</th>
                  <th className="py-2 pr-3 font-semibold">San pham</th>
                  <th className="py-2 pr-3 text-right font-semibold">So luong ban</th>
                  <th className="py-2 text-right font-semibold">Doanh thu</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((p, i) => (
                  <tr key={p.key} className={i % 2 === 0 ? "bg-gray-50" : ""}>
                    <td className="py-1.5 pr-3 font-medium">{i + 1}</td>
                    <td className="py-1.5 pr-3">{p.name}</td>
                    <td className="py-1.5 pr-3 text-right">{formatInteger(p.quantity)}</td>
                    <td className="py-1.5 text-right">{formatCurrency(p.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* == Section 6: Customer analysis == */}
        <section className="mb-8">
          <h3 className="mb-4 text-base font-bold uppercase tracking-wide border-b border-gray-300 pb-2">
            6. Phan tich khach hang
          </h3>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <MetricBox
              label="Khach hoat dong"
              value={formatInteger(current.activeCustomers)}
              delta={formatCountDelta(current.activeCustomers, previous.activeCustomers)}
            />
            <MetricBox
              label="Khach quay lai"
              value={formatInteger(current.repeatCustomers)}
              delta={formatCountDelta(current.repeatCustomers, previous.repeatCustomers)}
            />
            <MetricBox
              label="Chi tieu TB"
              value={formatCurrency(current.averageCustomerSpend)}
              delta={formatPercentDelta(current.averageCustomerSpend, previous.averageCustomerSpend)}
            />
            <MetricBox
              label="Khach hang moi"
              value={formatInteger(current.newCustomers)}
              delta={formatCountDelta(current.newCustomers, previous.newCustomers)}
            />
          </div>
        </section>

        {/* == Footer == */}
        <footer className="mt-12 border-t-2 border-gray-900 pt-6">
          <div className="grid grid-cols-2 gap-8">
            <div className="text-center">
              <p className="text-sm font-semibold">Nguoi lap bao cao</p>
              <p className="mt-16 text-sm">..................................</p>
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold">Giam doc / Chu cua hang</p>
              <p className="mt-16 text-sm">..................................</p>
            </div>
          </div>

          <p className="mt-8 text-center text-xs text-gray-400">
            Bao cao duoc tao tu dong boi Trevo &mdash; He thong quan ly ban hang
          </p>
        </footer>
      </div>

      {/* ---- Print styles ---- */}
      <style>{`
        @media print {
          @page {
            size: A4;
            margin: 12mm 10mm;
          }
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .revenue-report {
            max-width: 100% !important;
            padding: 0 !important;
            font-size: 11px !important;
          }
          .revenue-report table {
            page-break-inside: auto;
          }
          .revenue-report tr {
            page-break-inside: avoid;
          }
          .revenue-report section {
            page-break-inside: avoid;
          }
          .revenue-report footer {
            page-break-before: auto;
          }
        }
      `}</style>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function MetricBox({
  label,
  value,
  delta,
}: {
  label: string;
  value: string;
  delta: string;
}) {
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 print:border-gray-300">
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</p>
      <p className="mt-1 text-lg font-bold text-gray-900">{value}</p>
      {delta && (
        <p className={`mt-0.5 text-xs ${delta.startsWith("+") ? "text-emerald-600" : delta.startsWith("-") ? "text-red-600" : "text-gray-500"}`}>
          {delta} so voi ky truoc
        </p>
      )}
    </div>
  );
}

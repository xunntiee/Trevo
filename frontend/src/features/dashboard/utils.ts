import { CircleDollarSign, Package2, ReceiptText, Truck, UserRoundPlus } from "lucide-react";
import { formatCurrency } from "@/lib/order-ui";
import type { DashboardSummaryMetrics } from "@/lib/api-client";
import type {
  ChartOption,
  DashboardFocus,
  PeriodPreset,
  StatCardData,
} from "./types";

export const FOCUS_OPTIONS: Array<{ key: DashboardFocus; label: string }> = [
  { key: "sales", label: "Doanh số" },
  { key: "cashflow", label: "Dòng tiền" },
  { key: "customers", label: "Khách hàng" },
];

export const PERIOD_OPTIONS: Array<{ key: PeriodPreset; label: string }> = [
  { key: "today", label: "Hôm nay" },
  { key: "week", label: "Tuần này" },
  { key: "month", label: "Tháng này" },
  { key: "quarter", label: "Quý này" },
  { key: "year", label: "Năm nay" },
];

export const CHART_OPTIONS: Record<DashboardFocus, ChartOption[]> = {
  sales: [
    { key: "revenue", label: "Doanh thu", color: "#f59e0b", formatter: formatCurrency },
    { key: "profit", label: "Lợi nhuận", color: "#2563eb", formatter: formatCurrency },
    { key: "orders", label: "Đơn hàng", color: "#9ca3af", formatter: formatInteger },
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

export function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

export function endOfDay(date: Date) {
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

export function buildWindowRange(preset: PeriodPreset) {
  const now = new Date();
  const safeNow = now < endOfDay(now) ? now : endOfDay(now);

  if (preset === "today") {
    const displayStart = startOfDay(now);
    const displayEnd = endOfDay(now);
    const previousStart = addDays(displayStart, -1);
    const previousDisplayEnd = endOfDay(previousStart);

    return {
      displayStart,
      displayEnd,
      activeEnd: safeNow,
      previousStart,
      previousEnd: addMilliseconds(previousStart, safeNow.getTime() - displayStart.getTime()),
      previousDisplayEnd,
    };
  }

  if (preset === "week") {
    const displayStart = startOfWeek(now);
    const displayEnd = endOfDay(addDays(displayStart, 6));
    const previousStart = addDays(displayStart, -7);
    const previousDisplayEnd = endOfDay(addDays(previousStart, 6));

    return {
      displayStart,
      displayEnd,
      activeEnd: safeNow,
      previousStart,
      previousEnd: addMilliseconds(previousStart, safeNow.getTime() - displayStart.getTime()),
      previousDisplayEnd,
    };
  }

  if (preset === "month") {
    const displayStart = startOfMonth(now);
    const displayEnd = endOfMonth(now);
    const previousAnchor = addDays(displayStart, -1);
    const previousStart = startOfMonth(previousAnchor);
    const previousDisplayEnd = endOfMonth(previousAnchor);

    return {
      displayStart,
      displayEnd,
      activeEnd: safeNow,
      previousStart,
      previousEnd: addMilliseconds(previousStart, safeNow.getTime() - displayStart.getTime()),
      previousDisplayEnd,
    };
  }

  if (preset === "quarter") {
    const displayStart = startOfQuarter(now);
    const displayEnd = endOfQuarter(now);
    const previousAnchor = addDays(displayStart, -1);
    const previousStart = startOfQuarter(previousAnchor);
    const previousDisplayEnd = endOfQuarter(previousAnchor);

    return {
      displayStart,
      displayEnd,
      activeEnd: safeNow,
      previousStart,
      previousEnd: addMilliseconds(previousStart, safeNow.getTime() - displayStart.getTime()),
      previousDisplayEnd,
    };
  }

  const displayStart = startOfYear(now);
  const displayEnd = endOfYear(now);
  const previousAnchor = addDays(displayStart, -1);
  const previousStart = startOfYear(previousAnchor);
  const previousDisplayEnd = endOfYear(previousAnchor);

  return {
    displayStart,
    displayEnd,
    activeEnd: safeNow,
    previousStart,
    previousEnd: addMilliseconds(previousStart, safeNow.getTime() - displayStart.getTime()),
    previousDisplayEnd,
  };
}

/**
 * Tính khoảng thời gian từ ngày bắt đầu đến cuối ngày kết thúc tuỳ chỉnh.
 * Kỳ so sánh = khoảng thời gian có cùng độ dài ngay trước đó.
 */
export function buildCustomRange(from: Date, to: Date) {
  const displayStart = startOfDay(from);
  const displayEnd = endOfDay(to);
  const now = new Date();
  const safeActiveEnd = displayEnd < now ? displayEnd : now;

  // Số ms của khoảng chọn → dùng để tính kỳ trước có cùng độ dài
  const durationMs = displayEnd.getTime() - displayStart.getTime();
  const previousDisplayEnd = new Date(displayStart.getTime() - 1); // 1ms trước displayStart
  const previousStart = new Date(previousDisplayEnd.getTime() - durationMs);

  return {
    displayStart,
    displayEnd,
    activeEnd: safeActiveEnd,
    previousStart,
    previousEnd: new Date(previousStart.getTime() + (safeActiveEnd.getTime() - displayStart.getTime())),
    previousDisplayEnd,
  };
}

export function formatInteger(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatAxisCurrency(value: number) {
  const sign = value < 0 ? "-" : "";
  const absoluteValue = Math.abs(value);

  if (absoluteValue >= 1_000_000_000) {
    return `${sign}${Math.round(absoluteValue / 100_000_000) / 10}B`;
  }
  if (absoluteValue >= 1_000_000) {
    return `${sign}${Math.round(absoluteValue / 100_000) / 10}M`;
  }
  if (absoluteValue >= 1_000) {
    return `${sign}${Math.round(absoluteValue / 100) / 10}K`;
  }
  return `${Math.round(value)}`;
}

export function formatDateLabel(date: Date) {
  return new Intl.DateTimeFormat("vi-VN", {
    month: "long",
    day: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatShortDate(date: Date) {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
  }).format(date);
}

function formatPercentDelta(current: number, previous: number) {
  if (previous <= 0) {
    return current > 0 ? "+100.0% so với kỳ trước" : "0.0% so với kỳ trước";
  }

  const delta = ((current - previous) / previous) * 100;
  if (Math.abs(delta) < 0.05) {
    return "0.0% so với kỳ trước";
  }

  const prefix = delta > 0 ? "+" : "";
  return `${prefix}${delta.toFixed(1)}% so với kỳ trước`;
}

function formatCountDelta(current: number, previous: number) {
  const delta = current - previous;
  if (delta === 0) {
    return "0 so với kỳ trước";
  }

  const prefix = delta > 0 ? "+" : "";
  return `${prefix}${formatInteger(delta)} so với kỳ trước`;
}

export function buildSalesCards(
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
      delta: "- Theo dõi đơn chưa hoàn tất",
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

export function buildCashflowCards(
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
      title: "Hoàn / hủy",
      value: formatCurrency(current.refundAmount),
      delta: formatPercentDelta(current.refundAmount, previous.refundAmount),
      icon: UserRoundPlus,
      href: "/orders?paymentStatus=refunded",
    },
  ];
}

export function buildCustomerCards(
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

export function buildFinancialAnalyticsCards(
  current: DashboardSummaryMetrics,
  previous: DashboardSummaryMetrics,
  cashflowCurrent: { income: number; expense: number; net: number },
  cashflowPrevious: { income: number; expense: number; net: number },
): StatCardData[] {
  return [
    {
      title: "Tổng doanh thu",
      value: formatCurrency(current.revenue),
      delta: formatPercentDelta(current.revenue, previous.revenue),
      icon: CircleDollarSign,
      href: "/orders",
    },
    {
      title: "Tiền vào thực tế",
      value: formatCurrency(current.paidRevenue),
      delta: formatPercentDelta(current.paidRevenue, previous.paidRevenue),
      icon: CircleDollarSign,
      href: "/cashflow",
    },
    {
      title: "Tổng chi tiêu",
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
      value: formatInteger(current.processingOrders),
      delta: "- Theo dõi đơn chưa hoàn tất",
      icon: Truck,
      href: "/orders?status=pending",
    },
  ];
}

export const DASHBOARD_EMPTY_METRICS: DashboardSummaryMetrics = {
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

export const DASHBOARD_EMPTY_CASHFLOW = { income: 0, expense: 0, net: 0 };

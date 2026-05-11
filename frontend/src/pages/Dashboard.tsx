import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  CircleDollarSign,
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
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import { authClient } from "@/lib/auth-client";
import {
  getCashflowSummaryWithRange,
  listCustomers,
  listOrders,
  listProducts,
} from "@/lib/api-client";
import type {
  ApiContext,
  Customer,
  OrderRecord,
  Product,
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

type TopCustomerRow = {
  key: string;
  name: string;
  revenue: number;
  orders: number;
};

type TopProductRow = {
  key: string;
  name: string;
  quantity: number;
  revenue: number;
};

type ChartRow = {
  label: string;
  revenue: number;
  profit: number;
  orders: number;
  newCustomers: number;
  cashIn: number;
  cashOut: number;
  cashNet: number;
  buyers: number;
};

type StatCardData = {
  title: string;
  value: string;
  delta: string;
  icon: typeof CircleDollarSign;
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
  return new Intl.DateTimeFormat("en-US", {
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

function isWithinRange(value: string, start: Date, end: Date) {
  const target = new Date(value).getTime();
  return target >= start.getTime() && target <= end.getTime();
}

function getCustomerKey(order: OrderRecord) {
  return order.customerId || order.customer?.name || "Khach le";
}

function getCustomerName(order: OrderRecord) {
  return order.customer?.name || "Khách lẻ";
}

function isSuccessfulOrder(order: OrderRecord) {
  return (
    order.status !== "cancelled" &&
    order.paymentStatus !== "refunded" &&
    order.shippingStatus !== "returned"
  );
}

function isRefundedOrder(order: OrderRecord) {
  return (
    order.paymentStatus === "refunded" ||
    order.status === "cancelled" ||
    order.shippingStatus === "returned"
  );
}

async function fetchAllOrders(context: ApiContext) {
  const firstPage = await listOrders(context, { page: 1, limit: 100 });
  const rows = [...firstPage.data];

  for (let page = 2; page <= firstPage.pagination.totalPages; page += 1) {
    const nextPage = await listOrders(context, { page, limit: 100 });
    rows.push(...nextPage.data);
  }

  return rows;
}

async function fetchAllCustomers(context: ApiContext) {
  const firstPage = await listCustomers(context, { page: 1, limit: 100 });
  const rows = [...firstPage.data];

  for (let page = 2; page <= firstPage.pagination.totalPages; page += 1) {
    const nextPage = await listCustomers(context, { page, limit: 100 });
    rows.push(...nextPage.data);
  }

  return rows;
}

function buildTopCustomersByRevenue(orders: OrderRecord[]) {
  const grouped = new Map<string, TopCustomerRow>();

  for (const order of orders) {
    const key = getCustomerKey(order);
    const current = grouped.get(key) ?? {
      key,
      name: getCustomerName(order),
      revenue: 0,
      orders: 0,
    };

    current.revenue += order.total;
    current.orders += 1;
    grouped.set(key, current);
  }

  return [...grouped.values()].sort((left, right) => right.revenue - left.revenue).slice(0, 5);
}

function buildTopProductsByQuantity(orders: OrderRecord[]) {
  const grouped = new Map<string, TopProductRow>();

  for (const order of orders) {
    for (const item of order.items) {
      const key = item.productId || item.productName;
      const current = grouped.get(key) ?? {
        key,
        name: item.productName,
        quantity: 0,
        revenue: 0,
      };

      current.quantity += item.quantity;
      current.revenue += item.subtotal;
      grouped.set(key, current);
    }
  }

  return [...grouped.values()]
    .sort((left, right) => right.quantity - left.quantity || right.revenue - left.revenue)
    .slice(0, 5);
}

function buildChartRows(
  displayStart: Date,
  displayEnd: Date,
  successfulOrders: OrderRecord[],
  refundedOrders: OrderRecord[],
  customers: Customer[],
  products: Product[],
) {
  const productCostMap = new Map(products.map((product) => [product.id, product.costPrice]));
  const rows: ChartRow[] = [];
  const rowIndexByKey = new Map<string, number>();
  const buyersByDay = new Map<string, Set<string>>();

  for (
    let cursor = startOfDay(displayStart);
    cursor.getTime() <= displayEnd.getTime();
    cursor = addDays(cursor, 1)
  ) {
    const key = cursor.toISOString().slice(0, 10);
    rowIndexByKey.set(key, rows.length);
    rows.push({
      label: formatShortDate(cursor),
      revenue: 0,
      profit: 0,
      orders: 0,
      newCustomers: 0,
      cashIn: 0,
      cashOut: 0,
      cashNet: 0,
      buyers: 0,
    });
    buyersByDay.set(key, new Set());
  }

  for (const order of successfulOrders) {
    const key = order.createdAt.slice(0, 10);
    const rowIndex = rowIndexByKey.get(key);
    if (rowIndex === undefined) {
      continue;
    }

    rows[rowIndex].revenue += order.total;
    rows[rowIndex].orders += 1;
    rows[rowIndex].cashIn += order.paymentStatus === "paid" ? order.total : 0;

    let estimatedProfit = 0;
    for (const item of order.items) {
      const costPrice = productCostMap.get(item.productId) ?? 0;
      estimatedProfit += item.subtotal - costPrice * item.quantity;
    }
    rows[rowIndex].profit += estimatedProfit;
    buyersByDay.get(key)?.add(getCustomerKey(order));
  }

  for (const order of refundedOrders) {
    const key = order.updatedAt.slice(0, 10);
    const rowIndex = rowIndexByKey.get(key);
    if (rowIndex === undefined) {
      continue;
    }

    rows[rowIndex].cashOut += order.total;
  }

  for (const customer of customers) {
    const key = customer.createdAt.slice(0, 10);
    const rowIndex = rowIndexByKey.get(key);
    if (rowIndex === undefined) {
      continue;
    }

    rows[rowIndex].newCustomers += 1;
  }

  for (const [key, buyers] of buyersByDay.entries()) {
    const rowIndex = rowIndexByKey.get(key);
    if (rowIndex === undefined) {
      continue;
    }
    rows[rowIndex].buyers = buyers.size;
  }

  for (const row of rows) {
    row.cashNet = row.cashIn - row.cashOut;
  }

  return rows;
}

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

export default function DashboardPage() {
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

  const ordersQuery = useQuery({
    queryKey: ["dashboard-orders", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return fetchAllOrders(context);
    },
    enabled: Boolean(context && canViewDashboard),
  });

  const customersQuery = useQuery({
    queryKey: ["dashboard-customers", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return fetchAllCustomers(context);
    },
    enabled: Boolean(context && canViewDashboard),
  });

  const productsQuery = useQuery({
    queryKey: ["dashboard-products", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listProducts(context);
    },
    enabled: Boolean(context && canViewDashboard),
  });

  const currentCashflowQuery = useQuery({
    queryKey: [
      "dashboard-cashflow",
      context?.organizationId,
      period,
      windowRange.displayStart.toISOString(),
      windowRange.activeEnd.toISOString(),
    ],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return getCashflowSummaryWithRange(context, {
        from: windowRange.displayStart.toISOString(),
        to: windowRange.activeEnd.toISOString(),
      });
    },
    enabled: Boolean(context && canViewDashboard),
  });

  const previousCashflowQuery = useQuery({
    queryKey: [
      "dashboard-cashflow-previous",
      context?.organizationId,
      period,
      windowRange.previousStart.toISOString(),
      windowRange.previousEnd.toISOString(),
    ],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return getCashflowSummaryWithRange(context, {
        from: windowRange.previousStart.toISOString(),
        to: windowRange.previousEnd.toISOString(),
      });
    },
    enabled: Boolean(context && canViewDashboard),
  });

  if (isPending || accessPending) {
    return <DashboardSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Missing workspace context"
        message="Select an organization before reviewing dashboard metrics."
        className="mt-4"
      />
    );
  }

  if (!canViewDashboard) {
    return (
      <StatePanel
        tone="danger"
        title="Khong co quyen xem dashboard"
        message="Dashboard can quyen xem don hang, khach hang, san pham va cashflow de tong hop du lieu."
        className="mt-4"
      />
    );
  }

  if (
    ordersQuery.isLoading ||
    customersQuery.isLoading ||
    productsQuery.isLoading ||
    currentCashflowQuery.isLoading ||
    previousCashflowQuery.isLoading
  ) {
    return <DashboardSkeleton />;
  }

  const hasError =
    ordersQuery.isError ||
    customersQuery.isError ||
    productsQuery.isError ||
    currentCashflowQuery.isError ||
    previousCashflowQuery.isError;

  const allOrders = ordersQuery.data ?? [];
  const allCustomers = customersQuery.data ?? [];
  const allProducts = productsQuery.data ?? [];

  const currentOrders = allOrders.filter((order) =>
    isWithinRange(order.createdAt, windowRange.displayStart, windowRange.activeEnd),
  );
  const previousOrders = allOrders.filter((order) =>
    isWithinRange(order.createdAt, windowRange.previousStart, windowRange.previousEnd),
  );

  const successfulCurrentOrders = currentOrders.filter(isSuccessfulOrder);
  const successfulPreviousOrders = previousOrders.filter(isSuccessfulOrder);
  const refundedCurrentOrders = currentOrders.filter(isRefundedOrder);
  const refundedPreviousOrders = previousOrders.filter(isRefundedOrder);

  const currentCustomers = allCustomers.filter((customer) =>
    isWithinRange(customer.createdAt, windowRange.displayStart, windowRange.activeEnd),
  );
  const previousCustomers = allCustomers.filter((customer) =>
    isWithinRange(customer.createdAt, windowRange.previousStart, windowRange.previousEnd),
  );

  const currentRevenue = successfulCurrentOrders.reduce((sum, order) => sum + order.total, 0);
  const previousRevenue = successfulPreviousOrders.reduce((sum, order) => sum + order.total, 0);

  const currentUnitsSold = successfulCurrentOrders.reduce(
    (sum, order) => sum + order.items.reduce((itemSum, item) => itemSum + item.quantity, 0),
    0,
  );
  const previousUnitsSold = successfulPreviousOrders.reduce(
    (sum, order) => sum + order.items.reduce((itemSum, item) => itemSum + item.quantity, 0),
    0,
  );

  const currentOrderCount = currentOrders.length;
  const previousOrderCount = previousOrders.length;

  const currentProcessingCount = currentOrders.filter(
    (order) =>
      order.status !== "completed" &&
      order.status !== "cancelled" &&
      order.shippingStatus !== "completed",
  ).length;

  const currentNewCustomers = currentCustomers.length;
  const previousNewCustomers = previousCustomers.length;

  const currentPaidRevenue = successfulCurrentOrders
    .filter((order) => order.paymentStatus === "paid")
    .reduce((sum, order) => sum + order.total, 0);
  const previousPaidRevenue = successfulPreviousOrders
    .filter((order) => order.paymentStatus === "paid")
    .reduce((sum, order) => sum + order.total, 0);

  const currentRefundAmount = refundedCurrentOrders.reduce((sum, order) => sum + order.total, 0);
  const previousRefundAmount = refundedPreviousOrders.reduce((sum, order) => sum + order.total, 0);

  const currentPendingPaymentCount = currentOrders.filter(
    (order) => order.paymentStatus === "pending",
  ).length;
  const previousPendingPaymentCount = previousOrders.filter(
    (order) => order.paymentStatus === "pending",
  ).length;

  const currentCustomerKeys = new Set(successfulCurrentOrders.map(getCustomerKey));
  const previousCustomerKeys = new Set(successfulPreviousOrders.map(getCustomerKey));
  const currentActiveCustomers = currentCustomerKeys.size;
  const previousActiveCustomers = previousCustomerKeys.size;

  const currentCustomerOrderCounts = new Map<string, number>();
  for (const order of successfulCurrentOrders) {
    const key = getCustomerKey(order);
    currentCustomerOrderCounts.set(key, (currentCustomerOrderCounts.get(key) ?? 0) + 1);
  }
  const previousCustomerOrderCounts = new Map<string, number>();
  for (const order of successfulPreviousOrders) {
    const key = getCustomerKey(order);
    previousCustomerOrderCounts.set(key, (previousCustomerOrderCounts.get(key) ?? 0) + 1);
  }

  const currentRepeatCustomers = [...currentCustomerOrderCounts.values()].filter(
    (count) => count >= 2,
  ).length;
  const previousRepeatCustomers = [...previousCustomerOrderCounts.values()].filter(
    (count) => count >= 2,
  ).length;

  const currentAverageCustomerSpend = currentActiveCustomers
    ? currentRevenue / currentActiveCustomers
    : 0;
  const previousAverageCustomerSpend = previousActiveCustomers
    ? previousRevenue / previousActiveCustomers
    : 0;

  const currentCashSummary = currentCashflowQuery.data ?? {
    income: 0,
    expense: 0,
    net: 0,
  };
  const previousCashSummary = previousCashflowQuery.data ?? {
    income: 0,
    expense: 0,
    net: 0,
  };

  const topSpenders = buildTopCustomersByRevenue(successfulCurrentOrders);
  const topProducts = buildTopProductsByQuantity(successfulCurrentOrders);
  const chartRows = buildChartRows(
    windowRange.displayStart,
    windowRange.displayEnd,
    successfulCurrentOrders,
    refundedCurrentOrders,
    allCustomers,
    allProducts,
  );

  const chartOptions = CHART_OPTIONS[focus];
  const activeChartOption = chartOptions.find((option) => option.key === chartMetric) ?? chartOptions[0];
  const isChartEmpty = chartRows.every((row) => row[activeChartOption.key] === 0);

  let summaryCards: StatCardData[] = [];

  if (focus === "sales") {
    summaryCards = [
      {
        title: "Tổng doanh thu",
        value: formatCurrency(currentRevenue),
        delta: formatPercentDelta(currentRevenue, previousRevenue),
        icon: CircleDollarSign,
      },
      {
        title: "Sản phẩm đã bán",
        value: formatInteger(currentUnitsSold),
        delta: formatCountDelta(currentUnitsSold, previousUnitsSold),
        icon: Package2,
      },
      {
        title: "Tổng đơn",
        value: formatInteger(currentOrderCount),
        delta: formatCountDelta(currentOrderCount, previousOrderCount),
        icon: ReceiptText,
      },
      {
        title: "Đang xử lý",
        value: formatInteger(currentProcessingCount),
        delta: "— Theo dõi đơn chưa hoàn tất",
        icon: Truck,
      },
      {
        title: "Khách mới",
        value: formatInteger(currentNewCustomers),
        delta: formatCountDelta(currentNewCustomers, previousNewCustomers),
        icon: UserRoundPlus,
      },
    ];
  } else if (focus === "cashflow") {
    summaryCards = [
      {
        title: "Tiền vào",
        value: formatCurrency(currentPaidRevenue),
        delta: formatPercentDelta(currentPaidRevenue, previousPaidRevenue),
        icon: CircleDollarSign,
      },
      {
        title: "Tổng chi",
        value: formatCurrency(currentCashSummary.expense),
        delta: formatPercentDelta(currentCashSummary.expense, previousCashSummary.expense),
        icon: Package2,
      },
      {
        title: "Dòng tiền thuần",
        value: formatCurrency(currentCashSummary.net),
        delta: formatPercentDelta(currentCashSummary.net, previousCashSummary.net),
        icon: ReceiptText,
      },
      {
        title: "Đang xử lý",
        value: formatInteger(currentPendingPaymentCount),
        delta: formatCountDelta(currentPendingPaymentCount, previousPendingPaymentCount),
        icon: Truck,
      },
      {
        title: "Hoàn / huỷ",
        value: formatCurrency(currentRefundAmount),
        delta: formatPercentDelta(currentRefundAmount, previousRefundAmount),
        icon: UserRoundPlus,
      },
    ];
  } else {
    summaryCards = [
      {
        title: "Khách mới",
        value: formatInteger(currentNewCustomers),
        delta: formatCountDelta(currentNewCustomers, previousNewCustomers),
        icon: UserRoundPlus,
      },
      {
        title: "Khách hoạt động",
        value: formatInteger(currentActiveCustomers),
        delta: formatCountDelta(currentActiveCustomers, previousActiveCustomers),
        icon: CircleDollarSign,
      },
      {
        title: "Khách quay lại",
        value: formatInteger(currentRepeatCustomers),
        delta: formatCountDelta(currentRepeatCustomers, previousRepeatCustomers),
        icon: ReceiptText,
      },
      {
        title: "Chi tiêu TB",
        value: formatCurrency(currentAverageCustomerSpend),
        delta: formatPercentDelta(currentAverageCustomerSpend, previousAverageCustomerSpend),
        icon: Package2,
      },
      {
        title: "Tổng đơn",
        value: formatInteger(currentOrderCount),
        delta: formatCountDelta(currentOrderCount, previousOrderCount),
        icon: Truck,
      },
    ];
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
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Dashboard</p>
          <h1 className="text-3xl font-semibold tracking-tight">Tổng quan</h1>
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
          />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Card className="border-border shadow-sm shadow-black/[0.02]">
          <CardHeader className="space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <CardTitle className="text-2xl">Biểu đồ phát triển</CardTitle>
                <CardDescription className="text-base">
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
              <CardTitle className="text-2xl">Khách chi tiêu cao</CardTitle>
              <CardDescription className="text-base">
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
                      <TableRow key={row.key}>
                        <TableCell className="font-medium">{row.name}</TableCell>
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
              <CardTitle className="text-2xl">Sản phẩm bán chạy</CardTitle>
              <CardDescription className="text-base">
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
          {activeOrganization?.name ?? "Current workspace"}
        </Badge>
        <Badge variant="secondary" className="rounded-full px-3 py-1">
          Dashboard rebuilt in Ritel-style layout
        </Badge>
      </div>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  delta,
  icon: Icon,
}: {
  title: string;
  value: string;
  delta: string;
  icon: typeof CircleDollarSign;
}) {
  return (
    <Card className="border-border shadow-sm shadow-black/[0.02]">
      <CardContent className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <p className="text-[15px] font-medium text-foreground">{title}</p>
            <p className="text-4xl font-semibold tracking-tight text-foreground">{value}</p>
          </div>
          <div className="rounded-xl border border-border bg-background p-2.5">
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

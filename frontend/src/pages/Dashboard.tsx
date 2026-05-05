import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, Boxes, DollarSign, Landmark, Wallet } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getCashflowSummaryWithRange,
  getStockQuantities,
  listCategories,
  listOrders,
  listProducts,
} from "@/lib/api-client";
import { useApiContext } from "@/hooks/use-api-context";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
}

type TimeRange = "7d" | "30d" | "90d";

function getRangeDays(range: TimeRange) {
  if (range === "7d") {
    return 7;
  }
  if (range === "30d") {
    return 30;
  }
  return 90;
}

function parseDeliveryInfo(value: string | null) {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as {
      recipientName?: string | null;
      customerName?: string | null;
    };
  } catch {
    return null;
  }
}

export default function DashboardPage() {
  const { context, isPending } = useApiContext();
  const [range, setRange] = useState<TimeRange>("30d");
  const days = getRangeDays(range);
  const fromDate = useMemo(() => {
    const date = new Date();
    date.setDate(date.getDate() - days);
    date.setHours(0, 0, 0, 0);
    return date;
  }, [days]);

  const cashflowQuery = useQuery({
    queryKey: ["cashflow-summary", context?.organizationId, range],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return getCashflowSummaryWithRange(context, {
        from: fromDate.toISOString(),
      });
    },
    enabled: Boolean(context),
  });

  const categoriesQuery = useQuery({
    queryKey: ["categories", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listCategories(context);
    },
    enabled: Boolean(context),
  });

  const productsQuery = useQuery({
    queryKey: ["products", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listProducts(context);
    },
    enabled: Boolean(context),
  });

  const stockQuantitiesQuery = useQuery({
    queryKey: ["stock-quantities", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return getStockQuantities(context);
    },
    enabled: Boolean(context),
  });

  const ordersQuery = useQuery({
    queryKey: ["orders", context?.organizationId, "dashboard", range],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listOrders(context, { page: 1, limit: 300 });
    },
    enabled: Boolean(context),
  });

  if (isPending) {
    return (
      <div className="flex min-h-[220px] items-center justify-center rounded-xl border border-border bg-card">
        <p className="text-sm text-muted-foreground">Loading workspace metrics...</p>
      </div>
    );
  }

  if (!context) {
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        <p className="text-sm text-destructive">
          Missing workspace context. Please select an organization first.
        </p>
      </div>
    );
  }

  const cashflow = cashflowQuery.data ?? { income: 0, expense: 0, net: 0 };
  const categoriesCount = categoriesQuery.data?.length ?? 0;
  const productsCount = productsQuery.data?.length ?? 0;
  const totalStockUnits = Object.values(stockQuantitiesQuery.data?.quantities ?? {}).reduce(
    (sum, quantity) => sum + quantity,
    0,
  );

  const filteredOrders = (ordersQuery.data?.data ?? []).filter(
    (order) => new Date(order.createdAt).getTime() >= fromDate.getTime(),
  );

  const trendData = useMemo(() => {
    const daily = new Map<string, number>();
    for (const order of filteredOrders) {
      const key = new Date(order.createdAt).toISOString().slice(0, 10);
      const current = daily.get(key) ?? 0;
      daily.set(key, current + order.total);
    }

    return [...daily.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, revenue]) => ({ date: date.slice(5), revenue }));
  }, [filteredOrders]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const order of filteredOrders) {
      for (const item of order.items) {
        const current = map.get(item.productId) ?? {
          name: item.productName,
          qty: 0,
          revenue: 0,
        };
        current.qty += item.quantity;
        current.revenue += item.subtotal;
        map.set(item.productId, current);
      }
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [filteredOrders]);

  const topCustomers = useMemo(() => {
    const map = new Map<string, { label: string; orders: number; revenue: number }>();
    for (const order of filteredOrders) {
      const deliveryInfo = parseDeliveryInfo(order.deliveryInfo);
      const label =
        order.customer?.name ||
        deliveryInfo?.customerName ||
        deliveryInfo?.recipientName ||
        "Khach le";

      const key = order.customer?.id ?? `${label}`;
      const current = map.get(key) ?? { label, orders: 0, revenue: 0 };
      current.orders += 1;
      current.revenue += order.total;
      map.set(key, current);
    }

    return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [filteredOrders]);

  const cards = [
    {
      title: "Income",
      value: formatCurrency(cashflow.income),
      icon: Landmark,
    },
    {
      title: "Expense",
      value: formatCurrency(cashflow.expense),
      icon: Wallet,
    },
    {
      title: "Net Cashflow",
      value: formatCurrency(cashflow.net),
      icon: DollarSign,
    },
    {
      title: "Total Categories",
      value: `${categoriesCount}`,
      icon: Activity,
    },
    {
      title: "Total Products",
      value: `${productsCount}`,
      icon: Boxes,
    },
    {
      title: "Stock Units",
      value: `${totalStockUnits}`,
      icon: Boxes,
    },
  ];

  return (
    <div className="space-y-4 py-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Overview</h2>
        <Select value={range} onValueChange={(value) => setRange(value as TimeRange)}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <Card key={card.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
              <card.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{card.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Revenue trend</CardTitle>
          </CardHeader>
          <CardContent className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip formatter={(value: number) => formatCurrency(value)} />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="#2563eb"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top products</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topProducts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="h-20 text-center text-muted-foreground">
                      No order data in selected range.
                    </TableCell>
                  </TableRow>
                ) : (
                  topProducts.map((item) => (
                    <TableRow key={item.name}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell className="text-right">{item.qty}</TableCell>
                      <TableCell className="text-right">{formatCurrency(item.revenue)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Top customers</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead className="text-right">Orders</TableHead>
                <TableHead className="text-right">Revenue</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {topCustomers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="h-20 text-center text-muted-foreground">
                    No customer data in selected range.
                  </TableCell>
                </TableRow>
              ) : (
                topCustomers.map((item) => (
                  <TableRow key={item.label}>
                    <TableCell className="font-medium">{item.label}</TableCell>
                    <TableCell className="text-right">{item.orders}</TableCell>
                    <TableCell className="text-right">{formatCurrency(item.revenue)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

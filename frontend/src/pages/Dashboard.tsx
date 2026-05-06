import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Boxes,
  DollarSign,
  Landmark,
  Layers3,
  Package2,
  TrendingUp,
  UsersRound,
  Wallet,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import {
  getCashflowSummaryWithRange,
  getApiErrorMessage,
  listCategories,
  listOrders,
  listProducts,
} from "@/lib/api-client";
import { formatCurrency } from "@/lib/order-ui";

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

function DashboardSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-36 rounded-3xl" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={`dashboard-kpi-${index}`} className="h-32 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.95fr]">
        <Skeleton className="h-[380px] rounded-2xl" />
        <Skeleton className="h-[380px] rounded-2xl" />
      </div>
      <Skeleton className="h-[340px] rounded-2xl" />
    </div>
  );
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

  const filteredOrders = (ordersQuery.data?.data ?? []).filter(
    (order) => new Date(order.createdAt).getTime() >= fromDate.getTime(),
  );
  const summaryHasError =
    cashflowQuery.isError || categoriesQuery.isError || productsQuery.isError || ordersQuery.isError;

  const trendData = useMemo(() => {
    const daily = new Map<string, number>();
    for (const order of filteredOrders) {
      const key = new Date(order.createdAt).toISOString().slice(0, 10);
      daily.set(key, (daily.get(key) ?? 0) + order.total);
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
      const key = order.customer?.id ?? label;
      const current = map.get(key) ?? { label, orders: 0, revenue: 0 };
      current.orders += 1;
      current.revenue += order.total;
      map.set(key, current);
    }

    return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [filteredOrders]);

  const products = productsQuery.data ?? [];
  const cards = [
    {
      title: "Doanh thu",
      value: cashflowQuery.data ? formatCurrency(cashflowQuery.data.income) : "--",
      hint: "Tong tien da ghi nhan trong ky",
      icon: Landmark,
    },
    {
      title: "Chi phi",
      value: cashflowQuery.data ? formatCurrency(cashflowQuery.data.expense) : "--",
      hint: "Stock-in va chi phi van hanh da sync",
      icon: Wallet,
    },
    {
      title: "Dong tien rong",
      value: cashflowQuery.data ? formatCurrency(cashflowQuery.data.net) : "--",
      hint: "Doanh thu tru chi phi trong ky",
      icon: DollarSign,
    },
    {
      title: "Danh muc",
      value: categoriesQuery.data ? String(categoriesQuery.data.length) : "--",
      hint: "Do phu taxonomy san pham",
      icon: Layers3,
    },
    {
      title: "San pham",
      value: productsQuery.data ? String(productsQuery.data.length) : "--",
      hint: "Tong SKU dang co trong catalog",
      icon: Package2,
    },
    {
      title: "Ton kho",
      value: productsQuery.data
        ? `${products.reduce((sum, product) => sum + product.currentStock, 0)}`
        : "--",
      hint: "Tong don vi ton kho hien tai",
      icon: Boxes,
    },
  ];

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Overview"
        title="Business control tower"
        description="Track revenue health, stock coverage, and order momentum from one place before moving into operations."
        actions={
          <Select value={range} onValueChange={(value) => setRange(value as TimeRange)}>
            <SelectTrigger className="w-[150px] bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
        }
      />

      {summaryHasError ? (
        <StatePanel
          tone="danger"
          title="Some dashboard widgets could not be loaded"
          message="Trevo keeps the rest of the dashboard visible, but one or more data panels failed to refresh. Open the affected section and retry."
        />
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <Card key={card.title} className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">{card.title}</p>
                  <p className="text-2xl font-semibold tracking-tight">{card.value}</p>
                </div>
                <div className="rounded-2xl border border-border/70 bg-muted/20 p-3">
                  <card.icon className="size-5 text-muted-foreground" />
                </div>
              </div>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">{card.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.95fr]">
        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Revenue trend</CardTitle>
            <p className="text-sm text-muted-foreground">
              Monitor the sales curve inside the selected reporting window.
            </p>
          </CardHeader>
          <CardContent className="h-[340px]">
            {ordersQuery.isError ? (
              <StatePanel tone="danger" message={getApiErrorMessage(ordersQuery.error)} />
            ) : trendData.length === 0 ? (
              <EmptyState
                icon={TrendingUp}
                title="No order trend yet"
                description="Trevo will draw revenue movement here once confirmed or paid orders exist in the selected range."
                className="min-h-[260px]"
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tickLine={false} axisLine={false} />
                  <YAxis tickLine={false} axisLine={false} />
                  <Tooltip formatter={(value: number) => formatCurrency(value)} />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2.5}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Top products</CardTitle>
            <p className="text-sm text-muted-foreground">
              Best-selling lines by value within the current window.
            </p>
          </CardHeader>
          <CardContent>
            {ordersQuery.isError ? (
              <StatePanel tone="danger" message={getApiErrorMessage(ordersQuery.error)} />
            ) : topProducts.length === 0 ? (
              <EmptyState
                icon={Package2}
                title="No product ranking yet"
                description="Add a few orders first to show which items drive the most revenue."
                className="min-h-[260px]"
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topProducts.map((item) => (
                    <TableRow key={item.name}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell className="text-right">{item.qty}</TableCell>
                      <TableCell className="text-right">{formatCurrency(item.revenue)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Top customers</CardTitle>
          <p className="text-sm text-muted-foreground">
            Customers generating the strongest order volume and cash contribution.
          </p>
        </CardHeader>
        <CardContent>
          {ordersQuery.isError ? (
            <StatePanel tone="danger" message={getApiErrorMessage(ordersQuery.error)} />
          ) : topCustomers.length === 0 ? (
            <EmptyState
              icon={UsersRound}
              title="No customer leaders yet"
              description="Once orders are flowing, this section will rank the customers contributing the most revenue."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Orders</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topCustomers.map((item) => (
                  <TableRow key={item.label}>
                    <TableCell className="font-medium">{item.label}</TableCell>
                    <TableCell className="text-right">{item.orders}</TableCell>
                    <TableCell className="text-right">{formatCurrency(item.revenue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

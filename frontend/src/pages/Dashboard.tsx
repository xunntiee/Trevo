import { useQuery } from "@tanstack/react-query";
import { Activity, Boxes, DollarSign, Landmark, Wallet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getCashflowSummary,
  getStockQuantities,
  listCategories,
  listProducts,
} from "@/lib/api-client";
import { useApiContext } from "@/hooks/use-api-context";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
}

export default function DashboardPage() {
  const { context, isPending } = useApiContext();

  const cashflowQuery = useQuery({
    queryKey: ["cashflow-summary", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return getCashflowSummary(context);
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
    </div>
  );
}

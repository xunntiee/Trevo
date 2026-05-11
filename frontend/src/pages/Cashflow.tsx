import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Landmark, RefreshCw, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  getApiErrorMessage,
  getCashflowSummary,
  listExpenses,
  listIncomes,
  syncOrdersToIncomes,
  syncStockInToExpenses,
} from "@/lib/api-client";
import { formatCurrency } from "@/lib/order-ui";

function CashflowSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-36 rounded-3xl" />
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={`cashflow-kpi-${index}`} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-[420px] rounded-2xl" />
    </div>
  );
}

export default function CashflowPage() {
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canViewCashflow = can("cashflow", "view");
  const canSyncCashflow = can("cashflow", "update");

  const summaryQuery = useQuery({
    queryKey: ["cashflow-summary", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return getCashflowSummary(context);
    },
    enabled: Boolean(context && canViewCashflow),
  });

  const incomesQuery = useQuery({
    queryKey: ["cashflow-incomes", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listIncomes(context);
    },
    enabled: Boolean(context && canViewCashflow),
  });

  const expensesQuery = useQuery({
    queryKey: ["cashflow-expenses", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listExpenses(context);
    },
    enabled: Boolean(context && canViewCashflow),
  });

  const syncOrdersMutation = useMutation({
    mutationFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return syncOrdersToIncomes(context);
    },
    onSuccess: async (result) => {
      toast.success(`Synced ${result.syncedCount} order incomes`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["cashflow-summary", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["cashflow-incomes", context?.organizationId] }),
      ]);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const syncStockMutation = useMutation({
    mutationFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return syncStockInToExpenses(context);
    },
    onSuccess: async (result) => {
      toast.success(`Synced ${result.syncedCount} stock expenses`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["cashflow-summary", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["cashflow-expenses", context?.organizationId] }),
      ]);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const summary = useMemo(
    () => summaryQuery.data ?? { income: 0, expense: 0, net: 0 },
    [summaryQuery.data],
  );

  if (
    isPending ||
    accessPending ||
    summaryQuery.isLoading ||
    incomesQuery.isLoading ||
    expensesQuery.isLoading
  ) {
    return <CashflowSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Missing workspace context"
        message="Select an organization before reviewing cashflow."
        className="mt-4"
      />
    );
  }

  if (!canViewCashflow) {
    return (
      <StatePanel
        tone="danger"
        title="Khong co quyen xem cashflow"
        message="Role hien tai chua duoc cap quyen truy cap cashflow."
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Finance"
        title="Cashflow center"
        description="Monitor income, expenses, and synchronization coverage from sales and stock intake."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => syncOrdersMutation.mutate()}
              disabled={syncOrdersMutation.isPending || !canSyncCashflow}
            >
              <RefreshCw className="mr-2 size-4" />
              Sync orders
            </Button>
            <Button
              variant="outline"
              onClick={() => syncStockMutation.mutate()}
              disabled={syncStockMutation.isPending || !canSyncCashflow}
            >
              <RefreshCw className="mr-2 size-4" />
              Sync stock-in
            </Button>
          </>
        }
      />

      {summaryQuery.isError ? (
        <StatePanel tone="danger" message={getApiErrorMessage(summaryQuery.error)} />
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard
          icon={TrendingUp}
          label="Income"
          value={formatCurrency(summary.income)}
          hint="Revenue records generated from paid orders"
        />
        <MetricCard
          icon={TrendingDown}
          label="Expense"
          value={formatCurrency(summary.expense)}
          hint="Stock intake and other tracked cash outflow"
        />
        <MetricCard
          icon={Wallet}
          label="Net"
          value={formatCurrency(summary.net)}
          hint="Current operating cash position in Trevo"
        />
      </div>

      <Tabs defaultValue="incomes" className="space-y-4">
        <TabsList>
          <TabsTrigger value="incomes">Incomes</TabsTrigger>
          <TabsTrigger value="expenses">Expenses</TabsTrigger>
        </TabsList>

        <TabsContent value="incomes">
          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Income records</CardTitle>
            </CardHeader>
            <CardContent>
              {incomesQuery.isError ? (
                <StatePanel tone="danger" message={getApiErrorMessage(incomesQuery.error)} />
              ) : (incomesQuery.data?.data ?? []).length === 0 ? (
                <EmptyState
                  icon={Landmark}
                  title="No income records yet"
                  description="Paid orders will sync into income records, or you can trigger the sync action again from the header."
                  className="min-h-[280px]"
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-border/70">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(incomesQuery.data?.data ?? []).map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">{item.name}</TableCell>
                          <TableCell>{item.categoryId}</TableCell>
                          <TableCell className="text-right">{formatCurrency(item.amount)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="expenses">
          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Expense records</CardTitle>
            </CardHeader>
            <CardContent>
              {expensesQuery.isError ? (
                <StatePanel tone="danger" message={getApiErrorMessage(expensesQuery.error)} />
              ) : (expensesQuery.data?.data ?? []).length === 0 ? (
                <EmptyState
                  icon={Wallet}
                  title="No expense records yet"
                  description="Stock intake and other outgoing costs will appear here after synchronization."
                  className="min-h-[280px]"
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-border/70">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(expensesQuery.data?.data ?? []).map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">{item.name}</TableCell>
                          <TableCell>{item.categoryId}</TableCell>
                          <TableCell className="text-right">{formatCurrency(item.amount)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Wallet;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-semibold tracking-tight">{value}</p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-muted/20 p-3">
            <Icon className="size-5 text-muted-foreground" />
          </div>
        </div>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

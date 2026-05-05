import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useApiContext } from "@/hooks/use-api-context";
import {
  getApiErrorMessage,
  getCashflowSummary,
  listExpenses,
  listIncomes,
  syncOrdersToIncomes,
  syncStockInToExpenses,
} from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

export default function CashflowPage() {
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();

  const summaryQuery = useQuery({
    queryKey: ["cashflow-summary", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return getCashflowSummary(context);
    },
    enabled: Boolean(context),
  });

  const incomesQuery = useQuery({
    queryKey: ["cashflow-incomes", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listIncomes(context);
    },
    enabled: Boolean(context),
  });

  const expensesQuery = useQuery({
    queryKey: ["cashflow-expenses", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listExpenses(context);
    },
    enabled: Boolean(context),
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

  if (isPending) {
    return <p className="text-sm text-muted-foreground">Loading workspace context...</p>;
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

  return (
    <div className="space-y-4 py-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Cashflow summary</CardTitle>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => syncOrdersMutation.mutate()}
              disabled={syncOrdersMutation.isPending}
            >
              <RefreshCw className="mr-1 size-4" />
              Sync orders {"->"} incomes
            </Button>
            <Button
              variant="outline"
              onClick={() => syncStockMutation.mutate()}
              disabled={syncStockMutation.isPending}
            >
              <RefreshCw className="mr-1 size-4" />
              Sync stock-in {"->"} expenses
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {summaryQuery.isError ? (
            <p className="text-sm text-destructive">{getApiErrorMessage(summaryQuery.error)}</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-3">
              <SummaryItem label="Income" value={formatCurrency(summary.income)} />
              <SummaryItem label="Expense" value={formatCurrency(summary.expense)} />
              <SummaryItem label="Net" value={formatCurrency(summary.net)} />
            </div>
          )}
        </CardContent>
      </Card>

      <Tabs defaultValue="incomes">
        <TabsList>
          <TabsTrigger value="incomes">Incomes</TabsTrigger>
          <TabsTrigger value="expenses">Expenses</TabsTrigger>
        </TabsList>

        <TabsContent value="incomes">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Income records</CardTitle>
            </CardHeader>
            <CardContent>
              {incomesQuery.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading incomes...</p>
              ) : incomesQuery.isError ? (
                <p className="text-sm text-destructive">{getApiErrorMessage(incomesQuery.error)}</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(incomesQuery.data?.data ?? []).length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="h-20 text-center text-muted-foreground">
                          No income records.
                        </TableCell>
                      </TableRow>
                    ) : (
                      (incomesQuery.data?.data ?? []).map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">{item.name}</TableCell>
                          <TableCell>{item.categoryId}</TableCell>
                          <TableCell className="text-right">{formatCurrency(item.amount)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="expenses">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Expense records</CardTitle>
            </CardHeader>
            <CardContent>
              {expensesQuery.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading expenses...</p>
              ) : expensesQuery.isError ? (
                <p className="text-sm text-destructive">{getApiErrorMessage(expensesQuery.error)}</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(expensesQuery.data?.data ?? []).length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="h-20 text-center text-muted-foreground">
                          No expense records.
                        </TableCell>
                      </TableRow>
                    ) : (
                      (expensesQuery.data?.data ?? []).map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">{item.name}</TableCell>
                          <TableCell>{item.categoryId}</TableCell>
                          <TableCell className="text-right">{formatCurrency(item.amount)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold">{value}</p>
    </div>
  );
}

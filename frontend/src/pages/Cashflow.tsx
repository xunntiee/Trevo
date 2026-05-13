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
      toast.success(`Đã đồng bộ ${result.syncedCount} thu nhập từ đơn hàng`);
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
      toast.success(`Đã đồng bộ ${result.syncedCount} chi phí từ nhập kho`);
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
        title="Thiếu ngữ cảnh không gian làm việc"
        message="Vui lòng chọn tổ chức trước khi xem dòng tiền."
        className="mt-4"
      />
    );
  }

  if (!canViewCashflow) {
    return (
      <StatePanel
        tone="danger"
        title="Không có quyền xem dòng tiền"
        message="Vai trò hiện tại chưa được cấp quyền xem dòng tiền."
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Tài chính"
        title="Quản lý dòng tiền"
        description="Theo dõi thu nhập, chi phí và tình trạng đồng bộ từ bán hàng và nhập kho."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => syncOrdersMutation.mutate()}
              disabled={syncOrdersMutation.isPending || !canSyncCashflow}
            >
              <RefreshCw className="mr-2 size-4" />
              Đồng bộ đơn hàng
            </Button>
            <Button
              variant="outline"
              onClick={() => syncStockMutation.mutate()}
              disabled={syncStockMutation.isPending || !canSyncCashflow}
            >
              <RefreshCw className="mr-2 size-4" />
              Đồng bộ nhập kho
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
          label="Thu nhập"
          value={formatCurrency(summary.income)}
          hint="Doanh thu được ghi nhận từ các đơn hàng đã thanh toán"
        />
        <MetricCard
          icon={TrendingDown}
          label="Chi phí"
          value={formatCurrency(summary.expense)}
          hint="Nhập kho và các khoản chi khác được theo dõi"
        />
        <MetricCard
          icon={Wallet}
          label="Lợi nhuận ròng"
          value={formatCurrency(summary.net)}
          hint="Số dư tiền mặt vận hành hiện tại trên Trevo"
        />
      </div>

      <Tabs defaultValue="incomes" className="space-y-4">
        <TabsList>
          <TabsTrigger value="incomes">Thu nhập</TabsTrigger>
          <TabsTrigger value="expenses">Chi phí</TabsTrigger>
        </TabsList>

        <TabsContent value="incomes">
          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Danh sách thu nhập</CardTitle>
            </CardHeader>
            <CardContent>
              {incomesQuery.isError ? (
                <StatePanel tone="danger" message={getApiErrorMessage(incomesQuery.error)} />
              ) : (incomesQuery.data?.data ?? []).length === 0 ? (
                <EmptyState
                  icon={Landmark}
                  title="Chưa có bản ghi thu nhập"
                  description="Đơn hàng đã thanh toán sẽ được đồng bộ thành bản ghi thu nhập, hoặc bạn có thể nhấn đồng bộ lại từ thanh tiêu đề."
                  className="min-h-[280px]"
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-border/70">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tên</TableHead>
                        <TableHead>Danh mục</TableHead>
                        <TableHead className="text-right">Số tiền</TableHead>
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
              <CardTitle className="text-base">Danh sách chi phí</CardTitle>
            </CardHeader>
            <CardContent>
              {expensesQuery.isError ? (
                <StatePanel tone="danger" message={getApiErrorMessage(expensesQuery.error)} />
              ) : (expensesQuery.data?.data ?? []).length === 0 ? (
                <EmptyState
                  icon={Wallet}
                  title="Chưa có bản ghi chi phí"
                  description="Nhập kho và các khoản chi khác sẽ hiển thị tại đây sau khi đồng bộ."
                  className="min-h-[280px]"
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-border/70">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tên</TableHead>
                        <TableHead>Danh mục</TableHead>
                        <TableHead className="text-right">Số tiền</TableHead>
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

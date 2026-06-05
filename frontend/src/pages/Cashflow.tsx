import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Landmark, RefreshCw, Search, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  type ExpenseRecord,
  type IncomeRecord,
} from "@/lib/api-client";
import { formatCurrency, formatDateOnly } from "@/lib/order-ui";

const CASHFLOW_STATUS_OPTIONS = [
  { value: "all", label: "Tất cả trạng thái" },
  { value: "pending", label: "Đang chờ" },
  { value: "completed", label: "Hoàn tất" },
] as const;

const DEFAULT_INCOME_CATEGORIES = [
  { value: "all", label: "Tất cả danh mục" },
  { value: "orders", label: "Đơn hàng" },
] as const;

const DEFAULT_EXPENSE_CATEGORIES = [
  { value: "all", label: "Tất cả danh mục" },
  { value: "stock_in", label: "Nhập kho" },
] as const;

function CashflowSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-36 rounded-3xl" />
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={`cashflow-kpi-${index}`} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-[520px] rounded-2xl" />
    </div>
  );
}

function buildCategoryOptions<T extends { categoryId: string; categoryName?: string }>(
  defaults: ReadonlyArray<{ value: string; label: string }>,
  records: T[],
) {
  const map = new Map(defaults.map((item) => [item.value, item.label]));
  for (const record of records) {
    if (!map.has(record.categoryId)) {
      map.set(record.categoryId, record.categoryName ?? record.categoryId);
    }
  }

  return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
}

function getIncomeStatus(record: IncomeRecord) {
  return record.receivedDate
    ? { value: "completed" as const, label: "Đã nhận" }
    : { value: "pending" as const, label: "Đang chờ" };
}

function getExpenseStatus(record: ExpenseRecord) {
  return record.completedDate
    ? { value: "completed" as const, label: "Đã chi" }
    : { value: "pending" as const, label: "Đang chờ" };
}

export default function CashflowPage() {
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canViewCashflow = can("cashflow", "view");
  const canSyncCashflow = can("cashflow", "update");
  const [activeTab, setActiveTab] = useState<"incomes" | "expenses">("incomes");
  const [incomeSearch, setIncomeSearch] = useState("");
  const [incomeCategory, setIncomeCategory] = useState("all");
  const [incomeStatus, setIncomeStatus] = useState<"all" | "pending" | "completed">("all");
  const [incomePage, setIncomePage] = useState(1);
  const [incomeLimit, setIncomeLimit] = useState(10);
  const [expenseSearch, setExpenseSearch] = useState("");
  const [expenseCategory, setExpenseCategory] = useState("all");
  const [expenseStatus, setExpenseStatus] = useState<"all" | "pending" | "completed">("all");
  const [expensePage, setExpensePage] = useState(1);
  const [expenseLimit, setExpenseLimit] = useState(10);

  const deferredIncomeSearch = useDeferredValue(incomeSearch);
  const deferredExpenseSearch = useDeferredValue(expenseSearch);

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
    queryKey: [
      "cashflow-incomes",
      context?.organizationId,
      incomePage,
      incomeLimit,
      deferredIncomeSearch,
      incomeCategory,
      incomeStatus,
    ],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listIncomes(context, {
        page: incomePage,
        limit: incomeLimit,
        search: deferredIncomeSearch || undefined,
        categoryId: incomeCategory !== "all" ? incomeCategory : undefined,
        status: incomeStatus,
      });
    },
    enabled: Boolean(context && canViewCashflow),
  });

  const expensesQuery = useQuery({
    queryKey: [
      "cashflow-expenses",
      context?.organizationId,
      expensePage,
      expenseLimit,
      deferredExpenseSearch,
      expenseCategory,
      expenseStatus,
    ],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listExpenses(context, {
        page: expensePage,
        limit: expenseLimit,
        search: deferredExpenseSearch || undefined,
        categoryId: expenseCategory !== "all" ? expenseCategory : undefined,
        status: expenseStatus,
      });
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
      showSuccess(`Đã đồng bộ ${result.syncedCount} thu nhập từ đơn hàng`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["cashflow-summary", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["cashflow-incomes", context?.organizationId] }),
      ]);
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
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
      showSuccess(`Đã đồng bộ ${result.syncedCount} chi phí từ nhập kho`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["cashflow-summary", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["cashflow-expenses", context?.organizationId] }),
      ]);
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  useEffect(() => {
    setIncomePage(1);
  }, [deferredIncomeSearch, incomeCategory, incomeStatus]);

  useEffect(() => {
    setExpensePage(1);
  }, [deferredExpenseSearch, expenseCategory, expenseStatus]);

  const summary = useMemo(
    () => summaryQuery.data ?? { income: 0, expense: 0, net: 0 },
    [summaryQuery.data],
  );

  const incomeCategoryOptions = useMemo(
    () => buildCategoryOptions(DEFAULT_INCOME_CATEGORIES, incomesQuery.data?.data ?? []),
    [incomesQuery.data],
  );
  const expenseCategoryOptions = useMemo(
    () => buildCategoryOptions(DEFAULT_EXPENSE_CATEGORIES, expensesQuery.data?.data ?? []),
    [expensesQuery.data],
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
        <StatePanel
          tone="danger"
          message={getApiErrorMessage(summaryQuery.error)}
          action={
            <Button variant="outline" size="sm" onClick={() => summaryQuery.refetch()}>
              Thử lại
            </Button>
          }
        />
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
          hint="Số dư dòng tiền vận hành hiện tại trên Trevo"
        />
      </div>

      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "incomes" | "expenses")} className="space-y-4">
        <TabsList>
          <TabsTrigger value="incomes">Thu nhập</TabsTrigger>
          <TabsTrigger value="expenses">Chi phí</TabsTrigger>
        </TabsList>

        <TabsContent value="incomes">
          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader className="space-y-4">
              <div>
                <CardTitle className="text-base">Danh sách thu nhập</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  Tìm kiếm, lọc theo danh mục và trạng thái nhận tiền.
                </p>
              </div>

              <div className="grid gap-3 xl:grid-cols-[minmax(0,1.4fr)_repeat(2,minmax(0,0.8fr))]">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={incomeSearch}
                    onChange={(event) => setIncomeSearch(event.target.value)}
                    placeholder="Tìm theo tên thu nhập"
                    aria-label="Tìm kiếm thu nhập"
                    className="pl-9"
                  />
                </div>

                <Select value={incomeCategory} onValueChange={setIncomeCategory}>
                  <SelectTrigger>
                    <SelectValue placeholder="Danh mục" />
                  </SelectTrigger>
                  <SelectContent>
                    {incomeCategoryOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={incomeStatus}
                  onValueChange={(value) => setIncomeStatus(value as "all" | "pending" | "completed")}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Trạng thái" />
                  </SelectTrigger>
                  <SelectContent>
                    {CASHFLOW_STATUS_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {incomesQuery.isError ? (
                <StatePanel tone="danger" message={getApiErrorMessage(incomesQuery.error)} />
              ) : (incomesQuery.data?.data ?? []).length === 0 ? (
                <EmptyState
                  icon={Landmark}
                  title="Chưa có bản ghi thu nhập phù hợp"
                  description="Đơn hàng đã thanh toán sẽ được đồng bộ thành bản ghi thu nhập, hoặc bạn có thể nới điều kiện lọc để xem thêm dữ liệu."
                  className="min-h-[280px]"
                  action={
                    canSyncCashflow ? (
                      <Button
                        onClick={() => syncOrdersMutation.mutate()}
                        disabled={syncOrdersMutation.isPending}
                      >
                        Đồng bộ từ đơn đã thanh toán
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <>
                  <div className="overflow-hidden rounded-2xl border border-border/70">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Tên</TableHead>
                          <TableHead>Danh mục</TableHead>
                          <TableHead>Trạng thái</TableHead>
                          <TableHead>Ngày dự kiến</TableHead>
                          <TableHead className="text-right">Số tiền</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(incomesQuery.data?.data ?? []).map((item) => {
                          const status = getIncomeStatus(item);
                          return (
                            <TableRow key={item.id}>
                              <TableCell className="font-medium">{item.name}</TableCell>
                              <TableCell>{item.categoryName ?? item.categoryId}</TableCell>
                              <TableCell>
                                <StatusPill value={status.value} label={status.label} />
                              </TableCell>
                              <TableCell>{formatDateOnly(item.receivedDate ?? item.expectedDate)}</TableCell>
                              <TableCell className="text-right">{formatCurrency(item.amount)}</TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>

                  <PaginationBar
                    page={incomePage}
                    limit={incomeLimit}
                    total={incomesQuery.data?.pagination.total ?? 0}
                    totalPages={incomesQuery.data?.pagination.totalPages ?? 1}
                    shown={incomesQuery.data?.data.length ?? 0}
                    onPageChange={setIncomePage}
                    onLimitChange={(nextLimit) => {
                      setIncomeLimit(nextLimit);
                      setIncomePage(1);
                    }}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="expenses">
          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader className="space-y-4">
              <div>
                <CardTitle className="text-base">Danh sách chi phí</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  Theo dõi chi phí theo danh mục, trạng thái chi và từ khóa.
                </p>
              </div>

              <div className="grid gap-3 xl:grid-cols-[minmax(0,1.4fr)_repeat(2,minmax(0,0.8fr))]">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={expenseSearch}
                    onChange={(event) => setExpenseSearch(event.target.value)}
                    placeholder="Tìm theo tên chi phí"
                    aria-label="Tìm kiếm chi phí"
                    className="pl-9"
                  />
                </div>

                <Select value={expenseCategory} onValueChange={setExpenseCategory}>
                  <SelectTrigger>
                    <SelectValue placeholder="Danh mục" />
                  </SelectTrigger>
                  <SelectContent>
                    {expenseCategoryOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={expenseStatus}
                  onValueChange={(value) => setExpenseStatus(value as "all" | "pending" | "completed")}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Trạng thái" />
                  </SelectTrigger>
                  <SelectContent>
                    {CASHFLOW_STATUS_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {expensesQuery.isError ? (
                <StatePanel tone="danger" message={getApiErrorMessage(expensesQuery.error)} />
              ) : (expensesQuery.data?.data ?? []).length === 0 ? (
                <EmptyState
                  icon={Wallet}
                  title="Chưa có bản ghi chi phí phù hợp"
                  description="Nhập kho và các khoản chi khác sẽ hiển thị tại đây sau khi đồng bộ, hoặc bạn có thể nới bộ lọc để xem thêm dữ liệu."
                  className="min-h-[280px]"
                  action={
                    canSyncCashflow ? (
                      <Button
                        onClick={() => syncStockMutation.mutate()}
                        disabled={syncStockMutation.isPending}
                      >
                        Đồng bộ từ phiếu nhập
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <>
                  <div className="overflow-hidden rounded-2xl border border-border/70">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Tên</TableHead>
                          <TableHead>Danh mục</TableHead>
                          <TableHead>Trạng thái</TableHead>
                          <TableHead>Ngày dự kiến</TableHead>
                          <TableHead className="text-right">Số tiền</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(expensesQuery.data?.data ?? []).map((item) => {
                          const status = getExpenseStatus(item);
                          return (
                            <TableRow key={item.id}>
                              <TableCell className="font-medium">{item.name}</TableCell>
                              <TableCell>{item.categoryName ?? item.categoryId}</TableCell>
                              <TableCell>
                                <StatusPill value={status.value} label={status.label} />
                              </TableCell>
                              <TableCell>{formatDateOnly(item.completedDate ?? item.dueDate)}</TableCell>
                              <TableCell className="text-right">{formatCurrency(item.amount)}</TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>

                  <PaginationBar
                    page={expensePage}
                    limit={expenseLimit}
                    total={expensesQuery.data?.pagination.total ?? 0}
                    totalPages={expensesQuery.data?.pagination.totalPages ?? 1}
                    shown={expensesQuery.data?.data.length ?? 0}
                    onPageChange={setExpensePage}
                    onLimitChange={(nextLimit) => {
                      setExpenseLimit(nextLimit);
                      setExpensePage(1);
                    }}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function PaginationBar({
  page,
  limit,
  total,
  totalPages,
  shown,
  onPageChange,
  onLimitChange,
}: {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  shown: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground">
        Hiển thị {shown} / {total} bản ghi
      </p>

      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Hàng</span>
        <Select value={String(limit)} onValueChange={(value) => onLimitChange(Number.parseInt(value, 10))}>
          <SelectTrigger className="w-[84px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="10">10</SelectItem>
            <SelectItem value="20">20</SelectItem>
            <SelectItem value="50">50</SelectItem>
          </SelectContent>
        </Select>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(page - 1, 1))}
        >
          Trước
        </Button>
        <span className="text-sm text-muted-foreground">
          Trang {page} / {totalPages || 1}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= (totalPages || 1)}
          onClick={() => onPageChange(page + 1)}
        >
          Tiếp
        </Button>
      </div>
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

import { type FormEvent, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  PackageSearch,
  Search,
  SlidersHorizontal,
  Store,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Textarea } from "@/components/ui/textarea";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  createStockTransaction,
  getApiErrorMessage,
  listProducts,
  listStockTransactions,
  listSuppliers,
  type Product,
} from "@/lib/api-client";
import { formatDateTime } from "@/lib/order-ui";

function StockSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-36 rounded-3xl" />
      <div className="grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
        <Skeleton className="h-[520px] rounded-2xl" />
        <Skeleton className="h-[620px] rounded-2xl" />
      </div>
    </div>
  );
}

function getInventoryLabel(product: Product) {
  if (product.currentStock <= 0) {
    return { value: "cancelled" as const, label: "Hết hàng" };
  }
  if (product.currentStock <= (product.lowStockThreshold ?? 10)) {
    return { value: "pending" as const, label: "Tồn thấp" };
  }
  return { value: "confirmed" as const, label: "Đủ hàng" };
}

export default function StockPage() {
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canViewStock = can("stock", "view") && can("product", "view");
  const canCreateStockTransactions = can("stock", "create");

  const [productId, setProductId] = useState("");
  const [supplierId, setSupplierId] = useState("none");
  const [type, setType] = useState<"in" | "out" | "adjustment">("in");
  const [quantity, setQuantity] = useState("1");
  const [notes, setNotes] = useState("");

  const [stockSearch, setStockSearch] = useState("");
  const [stockStatusFilter, setStockStatusFilter] = useState<"all" | "low" | "out">("all");
  const [stockSupplierFilter, setStockSupplierFilter] = useState("all");
  const [stockPage, setStockPage] = useState(1);
  const [stockLimit, setStockLimit] = useState(100);

  const [transactionProductFilter, setTransactionProductFilter] = useState("all");
  const [transactionSupplierFilter, setTransactionSupplierFilter] = useState("all");
  const [transactionPage, setTransactionPage] = useState(1);
  const [transactionLimit, setTransactionLimit] = useState(10);
  const stockTableRef = useRef<HTMLDivElement | null>(null);

  const deferredStockSearch = useDeferredValue(stockSearch);

  const productsQuery = useQuery({
    queryKey: ["stock-products", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listProducts(context);
    },
    enabled: Boolean(context && canViewStock),
  });

  const suppliersQuery = useQuery({
    queryKey: ["stock-suppliers", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listSuppliers(context);
    },
    enabled: Boolean(context && canViewStock),
  });

  const transactionsQuery = useQuery({
    queryKey: [
      "stock-transactions",
      context?.organizationId,
      transactionPage,
      transactionLimit,
      transactionProductFilter,
      transactionSupplierFilter,
    ],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listStockTransactions(context, {
        page: transactionPage,
        limit: transactionLimit,
        productId: transactionProductFilter !== "all" ? transactionProductFilter : undefined,
        supplierId:
          transactionSupplierFilter !== "all" ? transactionSupplierFilter : undefined,
      });
    },
    enabled: Boolean(context && canViewStock),
  });

  const createMutation = useMutation({
    mutationFn: async (payload: {
      productId: string;
      supplierId?: string;
      type: "in" | "out" | "adjustment";
      quantity: number;
      notes?: string;
    }) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return createStockTransaction(context, payload);
    },
    onSuccess: async () => {
      toast.success("Đã tạo giao dịch kho");
      setQuantity("1");
      setNotes("");
      if (type !== "in") {
        setSupplierId("none");
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["products", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["stock-products", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["stock-transactions", context?.organizationId] }),
      ]);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  useEffect(() => {
    setStockPage(1);
    stockTableRef.current?.scrollTo({ top: 0, behavior: "auto" });
  }, [deferredStockSearch, stockStatusFilter, stockSupplierFilter]);

  useEffect(() => {
    setTransactionPage(1);
  }, [transactionProductFilter, transactionSupplierFilter]);

  useEffect(() => {
    if (type !== "in") {
      setSupplierId("none");
      return;
    }

    if (!productId || supplierId !== "none") {
      return;
    }

    const selectedProduct = (productsQuery.data ?? []).find((product) => product.id === productId);
    if (selectedProduct?.supplierRef) {
      setSupplierId(selectedProduct.supplierRef);
    }
  }, [productId, productsQuery.data, supplierId, type]);

  const productNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const product of productsQuery.data ?? []) {
      map.set(product.id, product.name);
    }
    return map;
  }, [productsQuery.data]);

  const supplierNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const supplier of suppliersQuery.data ?? []) {
      map.set(supplier.id, supplier.name);
    }
    return map;
  }, [suppliersQuery.data]);

  const totalUnits = useMemo(
    () => (productsQuery.data ?? []).reduce((sum, product) => sum + product.currentStock, 0),
    [productsQuery.data]
  );

  const lowStockCount = useMemo(
    () =>
      (productsQuery.data ?? []).filter(
        (product) => product.currentStock <= (product.lowStockThreshold ?? 10)
      ).length,
    [productsQuery.data]
  );

  const filteredProducts = useMemo(() => {
    const normalized = deferredStockSearch.trim().toLowerCase();

    return (productsQuery.data ?? []).filter((product) => {
      const matchesSearch =
        !normalized ||
        product.name.toLowerCase().includes(normalized) ||
        (product.sku ?? "").toLowerCase().includes(normalized) ||
        (product.barcode ?? "").toLowerCase().includes(normalized);

      if (!matchesSearch) {
        return false;
      }

      if (stockSupplierFilter !== "all" && product.supplierRef !== stockSupplierFilter) {
        return false;
      }

      if (stockStatusFilter === "low") {
        return product.currentStock <= (product.lowStockThreshold ?? 10);
      }

      if (stockStatusFilter === "out") {
        return product.currentStock <= 0;
      }

      return true;
    });
  }, [deferredStockSearch, productsQuery.data, stockStatusFilter, stockSupplierFilter]);

  const stockPagination = useMemo(() => {
    const total = filteredProducts.length;
    const totalPages = Math.max(1, Math.ceil(total / stockLimit));
    const safePage = Math.min(stockPage, totalPages);
    const offset = (safePage - 1) * stockLimit;

    return {
      page: safePage,
      limit: stockLimit,
      total,
      totalPages,
      items: filteredProducts.slice(offset, offset + stockLimit),
    };
  }, [filteredProducts, stockLimit, stockPage]);

  const stockRowVirtualizer = useVirtualizer({
    count: stockPagination.items.length,
    getScrollElement: () => stockTableRef.current,
    estimateSize: () => 53,
    overscan: 10,
  });

  const stockVirtualRows = stockRowVirtualizer.getVirtualItems();
  const stockTopPadding = stockVirtualRows.length > 0 ? (stockVirtualRows[0]?.start ?? 0) : 0;
  const stockBottomPadding =
    stockVirtualRows.length > 0
      ? stockRowVirtualizer.getTotalSize() -
        (stockVirtualRows[stockVirtualRows.length - 1]?.end ?? 0)
      : 0;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!productId) {
      toast.error("Vui lòng chọn sản phẩm");
      return;
    }

    const quantityValue = Number(quantity);
    if (!Number.isInteger(quantityValue) || quantityValue === 0) {
      toast.error("Số lượng phải là số nguyên khác 0");
      return;
    }

    if ((type === "in" || type === "out") && quantityValue < 0) {
      toast.error("Sử dụng số lượng dương cho nhập kho và xuất kho");
      return;
    }

    if (type === "in" && supplierId === "none") {
      toast.error("Vui lòng chọn nhà cung cấp cho giao dịch nhập kho");
      return;
    }

    createMutation.mutate({
      productId,
      supplierId: type === "in" && supplierId !== "none" ? supplierId : undefined,
      type,
      quantity: quantityValue,
      notes: notes.trim() || undefined,
    });
  };

  if (
    isPending ||
    accessPending ||
    productsQuery.isLoading ||
    suppliersQuery.isLoading ||
    transactionsQuery.isLoading
  ) {
    return <StockSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Thiếu ngữ cảnh không gian làm việc"
        message="Vui lòng chọn tổ chức trước khi quản lý kho."
        className="mt-4"
      />
    );
  }

  if (!canViewStock) {
    return (
      <StatePanel
        tone="danger"
        title="Không có quyền xem kho"
        message="Trang kho cần quyền xem tồn kho và sản phẩm."
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Kho hàng"
        title="Quản lý kho"
        description="Ghi nhận nhập, xuất và điều chỉnh tồn kho, đồng thời theo dõi số lượng hiện tại và lịch sử giao dịch."
      />

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard
          icon={Boxes}
          label="Sản phẩm theo dõi"
          value={String(productsQuery.data?.length ?? 0)}
          hint="Sản phẩm trong danh mục đang được theo dõi tồn kho"
        />
        <MetricCard
          icon={ArrowUpFromLine}
          label="Tổng tồn kho"
          value={String(totalUnits)}
          hint="Tổng số lượng tồn kho của tất cả sản phẩm"
        />
        <MetricCard
          icon={SlidersHorizontal}
          label="Cảnh báo tồn thấp"
          value={String(lowStockCount)}
          hint="Sản phẩm có số lượng tồn kho bằng hoặc dưới ngưỡng cảnh báo"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Tạo giao dịch kho</CardTitle>
            <p className="text-sm text-muted-foreground">
              Giao dịch nhập kho giờ có thể gắn trực tiếp với nhà cung cấp để theo dõi nguồn hàng.
            </p>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="stock-product">Sản phẩm</Label>
                <Select value={productId} onValueChange={setProductId} required>
                  <SelectTrigger id="stock-product">
                    <SelectValue placeholder="Chọn sản phẩm" />
                  </SelectTrigger>
                  <SelectContent>
                    {(productsQuery.data ?? []).map((product) => (
                      <SelectItem key={product.id} value={product.id}>
                        {product.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {type === "in" ? (
                <div className="space-y-2">
                  <Label htmlFor="stock-supplier">Nhà cung cấp</Label>
                  <Select value={supplierId} onValueChange={setSupplierId} required>
                    <SelectTrigger id="stock-supplier">
                      <SelectValue placeholder="Chọn nhà cung cấp" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Chọn nhà cung cấp</SelectItem>
                      {(suppliersQuery.data ?? []).map((supplier) => (
                        <SelectItem key={supplier.id} value={supplier.id}>
                          {supplier.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {!suppliersQuery.data?.length ? (
                    <p className="text-xs text-muted-foreground">
                      Chưa có nhà cung cấp nào. Tạo supplier trước khi ghi nhận nhập kho theo nguồn hàng.
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="stock-type">Loại giao dịch</Label>
                  <Select
                    value={type}
                    onValueChange={(value) => setType(value as "in" | "out" | "adjustment")}
                    required
                  >
                    <SelectTrigger id="stock-type">
                      <SelectValue placeholder="Chọn loại" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="in">Nhập kho</SelectItem>
                      <SelectItem value="out">Xuất kho</SelectItem>
                      <SelectItem value="adjustment">Điều chỉnh</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="stock-quantity">Số lượng</Label>
                  <Input
                    id="stock-quantity"
                    type="number"
                    step={1}
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="stock-notes">Ghi chú</Label>
                <Textarea
                  id="stock-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Lý do giao dịch, nội dung điều chỉnh hoặc ghi chú nhận hàng"
                />
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={createMutation.isPending || !canCreateStockTransactions}
                >
                  {createMutation.isPending ? "Đang lưu..." : "Tạo giao dịch"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader className="space-y-4">
              <div>
                <CardTitle className="text-base">Tồn kho hiện tại</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  Tìm nhanh sản phẩm, lọc trạng thái tồn kho và xem theo từng nhà cung cấp.
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_220px]">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={stockSearch}
                    onChange={(event) => setStockSearch(event.target.value)}
                    placeholder="Tìm theo tên, SKU hoặc mã vạch"
                    aria-label="Tìm kiếm sản phẩm trong kho"
                    className="pl-9"
                  />
                </div>

                <Select
                  value={stockStatusFilter}
                  onValueChange={(value) => setStockStatusFilter(value as "all" | "low" | "out")}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Lọc tồn kho" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả trạng thái</SelectItem>
                    <SelectItem value="low">Tồn thấp</SelectItem>
                    <SelectItem value="out">Hết hàng</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={stockSupplierFilter} onValueChange={setStockSupplierFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="Lọc theo nhà cung cấp" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả nhà cung cấp</SelectItem>
                    {(suppliersQuery.data ?? []).map((supplier) => (
                      <SelectItem key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {productsQuery.isError ? (
                <StatePanel tone="danger" message={getApiErrorMessage(productsQuery.error)} />
              ) : filteredProducts.length === 0 ? (
                <EmptyState
                  icon={PackageSearch}
                  title="Không có sản phẩm phù hợp"
                  description="Thử nới điều kiện tìm kiếm hoặc đổi bộ lọc trạng thái tồn kho/nhà cung cấp."
                  className="min-h-[220px]"
                />
              ) : (
                <>
                  <Table
                    containerRef={stockTableRef}
                    containerClassName="max-h-[420px] rounded-2xl border border-border/70"
                  >
                    <TableHeader className="sticky top-0 z-10 bg-background shadow-[0_1px_0_0_hsl(var(--border))]">
                      <TableRow>
                        <TableHead>Sản phẩm</TableHead>
                        <TableHead>Nhà cung cấp</TableHead>
                        <TableHead className="text-right">Số lượng</TableHead>
                        <TableHead>Trạng thái</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {stockTopPadding > 0 ? (
                        <TableRow aria-hidden="true">
                          <TableCell
                            colSpan={4}
                            className="p-0"
                            style={{ height: `${stockTopPadding}px` }}
                          />
                        </TableRow>
                      ) : null}
                      {stockVirtualRows.map((virtualRow) => {
                        const product = stockPagination.items[virtualRow.index];
                        const stockStatus = getInventoryLabel(product);
                        return (
                          <TableRow key={product.id} data-index={virtualRow.index}>
                            <TableCell className="font-medium">{product.name}</TableCell>
                            <TableCell>
                              {product.supplierRef
                                ? (supplierNameById.get(product.supplierRef) ?? product.supplierRef)
                                : "-"}
                            </TableCell>
                            <TableCell className="text-right">{product.currentStock}</TableCell>
                            <TableCell>
                              <StatusPill value={stockStatus.value} label={stockStatus.label} />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                      {stockBottomPadding > 0 ? (
                        <TableRow aria-hidden="true">
                          <TableCell
                            colSpan={4}
                            className="p-0"
                            style={{ height: `${stockBottomPadding}px` }}
                          />
                        </TableRow>
                      ) : null}
                    </TableBody>
                  </Table>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-muted-foreground">
                      Hiển thị {stockPagination.items.length} / {stockPagination.total} sản phẩm
                    </p>

                    <div className="flex items-center gap-2">
                      <Label htmlFor="stock-limit" className="text-xs text-muted-foreground">
                        Hàng
                      </Label>
                      <Select
                        value={String(stockLimit)}
                        onValueChange={(value) => {
                          setStockLimit(Number.parseInt(value, 10));
                          setStockPage(1);
                        }}
                      >
                        <SelectTrigger id="stock-limit" className="w-[84px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="25">25</SelectItem>
                          <SelectItem value="100">100</SelectItem>
                          <SelectItem value="250">250</SelectItem>
                        </SelectContent>
                      </Select>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={stockPagination.page <= 1}
                        onClick={() => setStockPage((prev) => Math.max(prev - 1, 1))}
                      >
                        Trước
                      </Button>
                      <span className="text-sm text-muted-foreground">
                        Trang {stockPagination.page} / {stockPagination.totalPages}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={stockPagination.page >= stockPagination.totalPages}
                        onClick={() => setStockPage((prev) => prev + 1)}
                      >
                        Tiếp
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader className="space-y-4">
              <div>
                <CardTitle className="text-base">Giao dịch gần đây</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  Theo dõi lịch sử nhập/xuất kho và lọc riêng các giao dịch theo nhà cung cấp.
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <Select value={transactionProductFilter} onValueChange={setTransactionProductFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="Lọc theo sản phẩm" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả sản phẩm</SelectItem>
                    {(productsQuery.data ?? []).map((product) => (
                      <SelectItem key={product.id} value={product.id}>
                        {product.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={transactionSupplierFilter}
                  onValueChange={setTransactionSupplierFilter}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Lọc theo nhà cung cấp" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả nhà cung cấp</SelectItem>
                    {(suppliersQuery.data ?? []).map((supplier) => (
                      <SelectItem key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {transactionsQuery.isError ? (
                <StatePanel tone="danger" message={getApiErrorMessage(transactionsQuery.error)} />
              ) : (transactionsQuery.data?.data ?? []).length === 0 ? (
                <EmptyState
                  icon={ArrowDownToLine}
                  title="Chưa có giao dịch kho"
                  description="Khi giao dịch kho đầu tiên được ghi nhận, lịch sử giao dịch sẽ hiển thị tại đây."
                  className="min-h-[220px]"
                />
              ) : (
                <>
                  <div className="overflow-hidden rounded-2xl border border-border/70">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Sản phẩm</TableHead>
                          <TableHead>Nhà cung cấp</TableHead>
                          <TableHead>Loại</TableHead>
                          <TableHead className="text-right">SL</TableHead>
                          <TableHead>Ngày tạo</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(transactionsQuery.data?.data ?? []).map((transaction) => (
                          <TableRow key={transaction.id}>
                            <TableCell className="font-medium">
                              {productNameById.get(transaction.productId) ?? transaction.productId}
                            </TableCell>
                            <TableCell>
                              {transaction.supplierId
                                ? (supplierNameById.get(transaction.supplierId) ?? transaction.supplierId)
                                : "-"}
                            </TableCell>
                            <TableCell>
                              <StatusPill
                                value={
                                  transaction.type === "out"
                                    ? "cancelled"
                                    : transaction.type === "adjustment"
                                      ? "shipping"
                                      : "confirmed"
                                }
                                label={
                                  transaction.type === "in"
                                    ? "Nhập kho"
                                    : transaction.type === "out"
                                      ? "Xuất kho"
                                      : "Điều chỉnh"
                                }
                              />
                            </TableCell>
                            <TableCell className="text-right">{transaction.quantity}</TableCell>
                            <TableCell>{formatDateTime(transaction.createdAt)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-muted-foreground">
                      Hiển thị {transactionsQuery.data?.data.length ?? 0} /{" "}
                      {transactionsQuery.data?.pagination.total ?? 0} giao dịch
                    </p>

                    <div className="flex items-center gap-2">
                      <Label
                        htmlFor="stock-transaction-limit"
                        className="text-xs text-muted-foreground"
                      >
                        Hàng
                      </Label>
                      <Select
                        value={String(transactionLimit)}
                        onValueChange={(value) => {
                          setTransactionLimit(Number.parseInt(value, 10));
                          setTransactionPage(1);
                        }}
                      >
                        <SelectTrigger id="stock-transaction-limit" className="w-[84px]">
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
                        disabled={transactionPage <= 1}
                        onClick={() => setTransactionPage((prev) => Math.max(prev - 1, 1))}
                      >
                        Trước
                      </Button>
                      <span className="text-sm text-muted-foreground">
                        Trang {transactionsQuery.data?.pagination.page ?? transactionPage} /{" "}
                        {transactionsQuery.data?.pagination.totalPages ?? 1}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={
                          transactionPage >= (transactionsQuery.data?.pagination.totalPages ?? 1)
                        }
                        onClick={() => setTransactionPage((prev) => prev + 1)}
                      >
                        Tiếp
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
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
  icon: typeof Boxes | typeof ArrowUpFromLine | typeof SlidersHorizontal | typeof Store;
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

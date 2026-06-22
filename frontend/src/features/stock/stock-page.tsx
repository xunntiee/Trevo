import { type FormEvent, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpFromLine,
  Boxes,
  SlidersHorizontal,
} from "lucide-react";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  createStockTransaction,
  getApiErrorMessage,
  listProducts,
  listStockTransactions,
  listSuppliers,
} from "@/lib/api-client";
import { CurrentStockCard } from "./components/current-stock-card";
import { RecentStockTransactionsCard } from "./components/recent-stock-transactions-card";
import { StockMetricCard } from "./components/stock-metric-card";
import { StockSkeleton } from "./components/stock-skeleton";
import { StockTransactionForm } from "./components/stock-transaction-form";

export default function StockPage() {
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canViewStock = can("stock", "view") && can("product", "view");
  const canCreateStockTransactions = can("stock", "create");
  const canViewSuppliers = can("supplier", "view");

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
    enabled: Boolean(context && canViewStock && canViewSuppliers),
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
      showSuccess("Đã tạo giao dịch kho");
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
      showError(getApiErrorMessage(error));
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
      showError("Vui lòng chọn sản phẩm");
      return;
    }

    const quantityValue = Number(quantity);
    if (!Number.isInteger(quantityValue) || quantityValue === 0) {
      showError("Số lượng phải là số nguyên khác 0");
      return;
    }

    if ((type === "in" || type === "out") && quantityValue < 0) {
      showError("Sử dụng số lượng dương cho nhập kho và xuất kho");
      return;
    }

    if (type === "in" && supplierId === "none") {
      showError("Vui lòng chọn nhà cung cấp cho giao dịch nhập kho");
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
        eyebrow="Kho vận"
        title="Quản lý kho"
        description="Ghi nhận nhập, xuất và điều chỉnh tồn kho, đồng thời theo dõi số lượng hiện tại và lịch sử giao dịch."
      />

      <div className="grid gap-4 md:grid-cols-3">
        <StockMetricCard
          icon={Boxes}
          label="Sản phẩm theo dõi"
          value={String(productsQuery.data?.length ?? 0)}
          hint="Sản phẩm trong danh mục đang được theo dõi tồn kho"
        />
        <StockMetricCard
          icon={ArrowUpFromLine}
          label="Tổng tồn kho"
          value={String(totalUnits)}
          hint="Tổng số lượng tồn kho của tất cả sản phẩm"
        />
        <StockMetricCard
          icon={SlidersHorizontal}
          label="Cảnh báo tồn thấp"
          value={String(lowStockCount)}
          hint="Sản phẩm có số lượng tồn kho bằng hoặc dưới ngưỡng cảnh báo"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
        <StockTransactionForm
          productId={productId}
          supplierId={supplierId}
          type={type}
          quantity={quantity}
          notes={notes}
          products={productsQuery.data ?? []}
          suppliers={suppliersQuery.data ?? []}
          canCreateStockTransactions={canCreateStockTransactions}
          isSubmitting={createMutation.isPending}
          onSubmit={handleSubmit}
          onProductChange={setProductId}
          onSupplierChange={setSupplierId}
          onTypeChange={setType}
          onQuantityChange={setQuantity}
          onNotesChange={setNotes}
        />

        <div className="space-y-4">
          <CurrentStockCard
            suppliers={suppliersQuery.data ?? []}
            stockSearch={stockSearch}
            stockStatusFilter={stockStatusFilter}
            stockSupplierFilter={stockSupplierFilter}
            stockLimit={stockLimit}
            stockPagination={stockPagination}
            stockVirtualRows={stockVirtualRows}
            stockTopPadding={stockTopPadding}
            stockBottomPadding={stockBottomPadding}
            stockTableRef={stockTableRef}
            supplierNameById={supplierNameById}
            errorMessage={productsQuery.isError ? getApiErrorMessage(productsQuery.error) : undefined}
            onStockSearchChange={setStockSearch}
            onStockStatusFilterChange={setStockStatusFilter}
            onStockSupplierFilterChange={setStockSupplierFilter}
            onStockLimitChange={(value) => {
              setStockLimit(value);
              setStockPage(1);
            }}
            onPreviousPage={() => setStockPage((prev) => Math.max(prev - 1, 1))}
            onNextPage={() => setStockPage((prev) => prev + 1)}
          />

          <RecentStockTransactionsCard
            products={productsQuery.data ?? []}
            suppliers={suppliersQuery.data ?? []}
            transactions={transactionsQuery.data?.data ?? []}
            pagination={transactionsQuery.data?.pagination}
            transactionProductFilter={transactionProductFilter}
            transactionSupplierFilter={transactionSupplierFilter}
            transactionPage={transactionPage}
            transactionLimit={transactionLimit}
            productNameById={productNameById}
            supplierNameById={supplierNameById}
            errorMessage={
              transactionsQuery.isError ? getApiErrorMessage(transactionsQuery.error) : undefined
            }
            onTransactionProductFilterChange={setTransactionProductFilter}
            onTransactionSupplierFilterChange={setTransactionSupplierFilter}
            onTransactionLimitChange={(value) => {
              setTransactionLimit(value);
              setTransactionPage(1);
            }}
            onPreviousPage={() => setTransactionPage((prev) => Math.max(prev - 1, 1))}
            onNextPage={() => setTransactionPage((prev) => prev + 1)}
          />
        </div>
      </div>
    </div>
  );
}

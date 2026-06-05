import { type FormEvent, useDeferredValue, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Edit3, Eye, Plus, Search, Store, Truck } from "lucide-react";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SafeDialogContent } from "@/components/safe-dialog-content";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
import { Input } from "@/components/ui/input";
import { IntegerInput } from "@/components/integer-input";
import { CurrencyInput } from "@/components/currency-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageSkeleton } from "@/components/page-skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  cancelPurchaseOrder,
  createPurchaseOrder,
  getApiErrorMessage,
  getPurchaseOrderById,
  listProducts,
  listPurchaseOrders,
  listSuppliers,
  receivePurchaseOrder,
  type PurchaseOrderDetail,
} from "@/lib/api-client";
import { formatCurrency, formatDateOnly, formatDateTime } from "@/lib/order-ui";

type DraftPurchaseOrderLine = {
  rowId: string;
  productId: string;
  quantity: string;
  unitCost: string;
};

const createPurchaseOrderSchema = z
  .object({
    supplierId: z.string().trim().min(1, "Vui lòng chọn nhà cung cấp."),
    notes: z.string().trim().optional(),
    items: z
      .array(
        z.object({
          productId: z.string().trim().min(1, "Vui lòng chọn sản phẩm."),
          quantity: z.coerce.number().int().positive("Số lượng phải lớn hơn 0."),
          unitCost: z.coerce.number().min(0, "Giá nhập không được âm."),
        })
      )
      .min(1, "Phiếu nhập phải có ít nhất một dòng hàng."),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    value.items.forEach((item, index) => {
      if (seen.has(item.productId)) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "productId"],
          message: "Không được chọn trùng sản phẩm trong cùng phiếu nhập.",
        });
      }
      seen.add(item.productId);
    });
  });

function makeDraftLine(): DraftPurchaseOrderLine {
  return {
    rowId: Math.random().toString(36).slice(2, 10),
    productId: "",
    quantity: "1",
    unitCost: "",
  };
}

const PurchaseOrdersSkeleton = () => <PageSkeleton variant="list" />;

function getStatusBadge(order: { status: "draft" | "received" | "cancelled" }) {
  if (order.status === "received") {
    return <Badge className="bg-emerald-600 hover:bg-emerald-600">Đã nhận hàng</Badge>;
  }
  if (order.status === "cancelled") {
    return <Badge variant="destructive">Đã hủy</Badge>;
  }
  return <Badge variant="secondary">Bản nháp</Badge>;
}

export default function PurchaseOrdersPage() {
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canViewPurchaseOrders = can("stock", "view");
  const canCreatePurchaseOrders = can("stock", "create");
  const canUpdatePurchaseOrders = can("stock", "update");

  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [statusFilter, setStatusFilter] = useState<"all" | "draft" | "received" | "cancelled">("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selectedPurchaseOrderId, setSelectedPurchaseOrderId] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [supplierId, setSupplierId] = useState("none");
  const [notes, setNotes] = useState("");
  const [draftItems, setDraftItems] = useState<DraftPurchaseOrderLine[]>([makeDraftLine()]);

  const suppliersQuery = useQuery({
    queryKey: ["purchase-order-suppliers", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listSuppliers(context);
    },
    enabled: Boolean(context && canViewPurchaseOrders),
  });

  const productsQuery = useQuery({
    queryKey: ["purchase-order-products", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listProducts(context);
    },
    enabled: Boolean(context && canViewPurchaseOrders),
  });

  const purchaseOrdersQuery = useQuery({
    queryKey: [
      "purchase-orders",
      context?.organizationId,
      page,
      limit,
      deferredSearch,
      statusFilter,
    ],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listPurchaseOrders(context, {
        page,
        limit,
        search: deferredSearch || undefined,
        status: statusFilter,
      });
    },
    enabled: Boolean(context && canViewPurchaseOrders),
  });

  const purchaseOrderDetailQuery = useQuery({
    queryKey: ["purchase-order-detail", context?.organizationId, selectedPurchaseOrderId],
    queryFn: async () => {
      if (!context || !selectedPurchaseOrderId) {
        throw new Error("Missing purchase order context");
      }
      return getPurchaseOrderById(context, selectedPurchaseOrderId);
    },
    enabled: Boolean(context && canViewPurchaseOrders && selectedPurchaseOrderId),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      const parsed = createPurchaseOrderSchema.safeParse({
        supplierId: supplierId === "none" ? "" : supplierId,
        notes,
        items: draftItems.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          unitCost: item.unitCost,
        })),
      });

      if (!parsed.success) {
        const errors: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const firstKey = issue.path[0];
          if (typeof firstKey === "string" && !errors[firstKey]) {
            errors[firstKey] = issue.message;
          }
        }
        setFieldErrors(errors);
        throw new Error("invalid-form");
      }

      setFieldErrors({});

      return createPurchaseOrder(context, {
        supplierId: parsed.data.supplierId,
        notes: parsed.data.notes?.trim() ? parsed.data.notes.trim() : null,
        items: parsed.data.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          unitCost: item.unitCost,
        })),
      });
    },
    onSuccess: async (data) => {
      showSuccess("Đã tạo phiếu nhập");
      setSelectedPurchaseOrderId(data.id);
      setIsDialogOpen(false);
      resetDraftForm();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["purchase-orders", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["purchase-order-detail", context?.organizationId] }),
      ]);
    },
    onError: (error) => {
      if (error instanceof Error && error.message === "invalid-form") {
        return;
      }
      showError(getApiErrorMessage(error));
    },
  });

  const receiveMutation = useMutation({
    mutationFn: async (purchaseOrderId: string) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return receivePurchaseOrder(context, purchaseOrderId);
    },
    onSuccess: async (data) => {
      showSuccess("Đã nhận hàng và nhập kho");
      setSelectedPurchaseOrderId(data.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["purchase-orders", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["purchase-order-detail", context?.organizationId, data.id] }),
        queryClient.invalidateQueries({ queryKey: ["products", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["stock-products", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["stock-transactions", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["supplier-detail", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["cashflow-summary", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["cashflow-expenses", context?.organizationId] }),
      ]);
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (purchaseOrderId: string) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return cancelPurchaseOrder(context, purchaseOrderId);
    },
    onSuccess: async (data) => {
      showSuccess("Đã hủy phiếu nhập");
      setSelectedPurchaseOrderId(data.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["purchase-orders", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["purchase-order-detail", context?.organizationId, data.id] }),
      ]);
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const purchaseOrders = purchaseOrdersQuery.data?.data ?? [];
  const purchaseOrderPagination = purchaseOrdersQuery.data?.pagination;
  const availableProducts = useMemo(
    () =>
      (productsQuery.data ?? []).filter(
        (product) => product.supplierRef === (supplierId === "none" ? null : supplierId) && product.isActive,
      ),
    [productsQuery.data, supplierId],
  );
  const productById = useMemo(
    () => new Map((productsQuery.data ?? []).map((product) => [product.id, product])),
    [productsQuery.data],
  );
  const draftSubtotal = useMemo(
    () =>
      draftItems.reduce((sum, item) => {
        const quantityValue = Number(item.quantity) || 0;
        const unitCostValue = Number(item.unitCost) || 0;
        return sum + quantityValue * unitCostValue;
      }, 0),
    [draftItems],
  );
  const draftCount = useMemo(
    () => purchaseOrders.filter((order) => order.status === "draft").length,
    [purchaseOrders],
  );
  const receivedValue = useMemo(
    () =>
      purchaseOrders
        .filter((order) => order.status === "received")
        .reduce((sum, order) => sum + order.totalCost, 0),
    [purchaseOrders],
  );

  useEffect(() => {
    setPage(1);
  }, [deferredSearch, statusFilter]);

  useEffect(() => {
    if (
      selectedPurchaseOrderId &&
      purchaseOrders.length > 0 &&
      !purchaseOrders.some((order) => order.id === selectedPurchaseOrderId)
    ) {
      setSelectedPurchaseOrderId(null);
    }
  }, [purchaseOrders, selectedPurchaseOrderId]);

  function resetDraftForm() {
    setSupplierId("none");
    setNotes("");
    setDraftItems([makeDraftLine()]);
    setFieldErrors({});
  }

  function openCreateDialog() {
    resetDraftForm();
    setIsDialogOpen(true);
  }

  const isPurchaseOrderDraftDirty =
    isDialogOpen &&
    (supplierId !== "none" ||
      notes.trim().length > 0 ||
      draftItems.some(
        (item) =>
          item.productId !== "" ||
          item.quantity !== "1" ||
          item.unitCost !== "",
      ) ||
      draftItems.length > 1);
  useUnsavedChangesWarning(isPurchaseOrderDraftDirty);

  function updateDraftLine(rowId: string, updater: (current: DraftPurchaseOrderLine) => DraftPurchaseOrderLine) {
    setDraftItems((current) => current.map((item) => (item.rowId === rowId ? updater(item) : item)));
  }

  function handleSupplierChange(nextSupplierId: string) {
    setSupplierId(nextSupplierId);
    setDraftItems([makeDraftLine()]);
  }

  function addDraftLine() {
    setDraftItems((current) => [...current, makeDraftLine()]);
  }

  function removeDraftLine(rowId: string) {
    setDraftItems((current) => (current.length === 1 ? current : current.filter((item) => item.rowId !== rowId)));
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createMutation.mutate();
  }

  if (isPending || accessPending || suppliersQuery.isLoading || productsQuery.isLoading || purchaseOrdersQuery.isLoading) {
    return <PurchaseOrdersSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Thiếu ngữ cảnh không gian làm việc"
        message="Vui lòng chọn tổ chức trước khi quản lý phiếu nhập."
        className="mt-4"
      />
    );
  }

  if (!canViewPurchaseOrders) {
    return (
      <StatePanel
        tone="danger"
        title="Không có quyền xem phiếu nhập"
        message="Trang này đang dùng quyền kho để mở khóa nghiệp vụ nhập hàng theo nhà cung cấp."
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Sản phẩm và kho"
        title="Phiếu nhập hàng"
        description="Tạo phiếu nhập theo nhà cung cấp, nhận hàng để tự động nhập kho và ghi nhận chi phí vốn."
        actions={
          <Button onClick={openCreateDialog} disabled={!canCreatePurchaseOrders || (suppliersQuery.data ?? []).length === 0}>
            <Plus className="mr-2 size-4" />
            Tạo phiếu nhập
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <PurchaseMetricCard
          icon={Truck}
          label="Tổng phiếu"
          value={String(purchaseOrderPagination?.total ?? purchaseOrders.length)}
          hint="Danh sách phiếu nhập đang theo dõi trong trang hiện tại"
        />
        <PurchaseMetricCard
          icon={Edit3}
          label="Bản nháp"
          value={String(draftCount)}
          hint="Các phiếu còn chờ xác nhận nhận hàng"
        />
        <PurchaseMetricCard
          icon={Store}
          label="Đã nhập"
          value={formatCurrency(receivedValue)}
          hint="Giá trị vốn của các phiếu đã nhận trong tập dữ liệu đang xem"
        />
      </div>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardContent className="grid gap-4 p-5 md:grid-cols-[minmax(0,1fr)_220px_120px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm theo mã phiếu, nhà cung cấp hoặc ghi chú"
              aria-label="Tìm kiếm phiếu nhập"
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}>
            <SelectTrigger>
              <SelectValue placeholder="Lọc trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              <SelectItem value="draft">Bản nháp</SelectItem>
              <SelectItem value="received">Đã nhận hàng</SelectItem>
              <SelectItem value="cancelled">Đã hủy</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={String(limit)}
            onValueChange={(value) => {
              setLimit(Number(value));
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10</SelectItem>
              <SelectItem value="20">20</SelectItem>
              <SelectItem value="50">50</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Danh sách phiếu nhập</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {purchaseOrdersQuery.isError ? (
            <StatePanel tone="danger" message={getApiErrorMessage(purchaseOrdersQuery.error)} />
          ) : purchaseOrders.length === 0 ? (
            <EmptyState
              icon={Truck}
              title={deferredSearch || statusFilter !== "all" ? "Không có phiếu nhập phù hợp" : "Chưa có phiếu nhập"}
              description={
                deferredSearch || statusFilter !== "all"
                  ? "Thử thay đổi từ khóa hoặc bộ lọc để mở rộng kết quả."
                  : "Tạo phiếu nhập đầu tiên để quản lý luồng mua hàng theo nhà cung cấp."
              }
              action={
                deferredSearch || statusFilter !== "all" ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("all");
                    }}
                  >
                    Xóa bộ lọc
                  </Button>
                ) : (
                  <Button onClick={openCreateDialog} disabled={!canCreatePurchaseOrders}>
                    <Plus className="mr-2 size-4" />
                    Tạo phiếu nhập
                  </Button>
                )
              }
            />
          ) : (
            <>
              <div className="overflow-hidden rounded-2xl border border-border/70">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Phiếu nhập</TableHead>
                      <TableHead>Nhà cung cấp</TableHead>
                      <TableHead className="text-right">Mặt hàng</TableHead>
                      <TableHead className="text-right">Tổng vốn</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead>Ngày tạo</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {purchaseOrders.map((order) => (
                      <TableRow
                        key={order.id}
                        className={order.id === selectedPurchaseOrderId ? "bg-muted/30" : undefined}
                      >
                        <TableCell>
                          <div className="space-y-1">
                            <p className="font-medium">{order.purchaseNumber}</p>
                            <p className="text-sm text-muted-foreground">{order.notes || "Không có ghi chú"}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <p className="font-medium">{order.supplierName}</p>
                            <p className="text-sm text-muted-foreground">{order.supplierCode || "Chưa có mã NCC"}</p>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">{order.itemCount}</TableCell>
                        <TableCell className="text-right">{formatCurrency(order.totalCost)}</TableCell>
                        <TableCell>{getStatusBadge(order)}</TableCell>
                        <TableCell>{formatDateTime(order.createdAt)}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" title="Chi tiết phiếu nhập" onClick={() => setSelectedPurchaseOrderId(order.id)}>
                            <Eye className="size-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  Trang {purchaseOrderPagination?.page ?? 1} / {Math.max(purchaseOrderPagination?.totalPages ?? 1, 1)}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((current) => Math.max(current - 1, 1))}
                    disabled={(purchaseOrderPagination?.page ?? 1) <= 1}
                  >
                    Trước
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPage((current) =>
                        Math.min(current + 1, purchaseOrderPagination?.totalPages ?? current + 1),
                      )
                    }
                    disabled={(purchaseOrderPagination?.page ?? 1) >= (purchaseOrderPagination?.totalPages ?? 1)}
                  >
                    Sau
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {selectedPurchaseOrderId ? (
        purchaseOrderDetailQuery.isLoading ? (
          <PurchaseOrdersSkeleton />
        ) : purchaseOrderDetailQuery.isError ? (
          <StatePanel
            tone="danger"
            title="Không tải được chi tiết phiếu nhập"
            message={getApiErrorMessage(purchaseOrderDetailQuery.error)}
            action={
              <Button variant="outline" onClick={() => purchaseOrderDetailQuery.refetch()}>
                Thử lại
              </Button>
            }
          />
        ) : purchaseOrderDetailQuery.data ? (
          <PurchaseOrderDetailCard
            purchaseOrder={purchaseOrderDetailQuery.data}
            canUpdate={canUpdatePurchaseOrders}
            isReceiving={receiveMutation.isPending}
            isCancelling={cancelMutation.isPending}
            onClose={() => setSelectedPurchaseOrderId(null)}
            onReceive={() => receiveMutation.mutate(purchaseOrderDetailQuery.data.id)}
            onCancel={() => cancelMutation.mutate(purchaseOrderDetailQuery.data.id)}
          />
        ) : null
      ) : null}

      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) {
            setFieldErrors({});
          }
        }}
      >
        <SafeDialogContent
          isDirty={isPurchaseOrderDraftDirty}
          className="max-h-[92vh] overflow-y-auto sm:max-w-4xl"
        >
          <DialogHeader>
            <DialogTitle>Tạo phiếu nhập hàng</DialogTitle>
            <DialogDescription>
              Chọn nhà cung cấp, thêm các sản phẩm liên kết và tạo một bản nháp trước khi nhận hàng vào kho.
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="grid gap-4 md:grid-cols-[280px_minmax(0,1fr)]">
              <div className="space-y-2">
                <Label htmlFor="purchase-order-supplier">Nhà cung cấp</Label>
                <Select value={supplierId} onValueChange={handleSupplierChange}>
                  <SelectTrigger id="purchase-order-supplier">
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
                {fieldErrors.supplierId ? <p className="text-xs text-destructive">{fieldErrors.supplierId}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="purchase-order-notes">Ghi chú</Label>
                <Textarea
                  id="purchase-order-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Ví dụ: lô hàng đầu tháng, ưu tiên kiểm tra chất lượng trước khi nhập kho"
                />
              </div>
            </div>

            <Card className="border-border/70">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Dòng hàng</CardTitle>
                <Button type="button" variant="outline" size="sm" onClick={addDraftLine}>
                  <Plus className="mr-2 size-4" />
                  Thêm dòng
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {draftItems.map((item, index) => {
                  const selectedProduct = productById.get(item.productId);
                  const rowSubtotal = (Number(item.quantity) || 0) * (Number(item.unitCost) || 0);

                  return (
                    <div
                      key={item.rowId}
                      className="grid gap-3 rounded-2xl border border-border/70 p-4 lg:grid-cols-[minmax(0,1.7fr)_120px_160px_auto]"
                    >
                      <div className="space-y-2">
                        <Label>Sản phẩm #{index + 1}</Label>
                        <Select
                          value={item.productId || "none"}
                          onValueChange={(value) => {
                            const nextProductId = value === "none" ? "" : value;
                            const nextProduct = productById.get(nextProductId);
                            updateDraftLine(item.rowId, (current) => ({
                              ...current,
                              productId: nextProductId,
                              unitCost:
                                current.unitCost.trim().length > 0
                                  ? current.unitCost
                                  : String(nextProduct?.costPrice ?? ""),
                            }));
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue
                              placeholder={
                                supplierId === "none"
                                  ? "Chọn nhà cung cấp trước"
                                  : availableProducts.length > 0
                                    ? "Chọn sản phẩm"
                                    : "Nhà cung cấp này chưa có sản phẩm"
                              }
                            />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Chọn sản phẩm</SelectItem>
                            {availableProducts.map((product) => (
                              <SelectItem key={product.id} value={product.id}>
                                {product.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          {selectedProduct
                            ? `${selectedProduct.sku || "Không có SKU"} • Tồn hiện tại ${selectedProduct.currentStock}`
                            : "Mỗi dòng hàng sẽ snapshot lại tên và giá vốn tại thời điểm tạo phiếu."}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label>Số lượng</Label>
                        <IntegerInput
                          min={1}
                          value={item.quantity === "" ? "" : Number(item.quantity)}
                          onChange={(v) =>
                            updateDraftLine(item.rowId, (current) => ({
                              ...current,
                              quantity: v === undefined ? "" : String(v),
                            }))
                          }
                        />
                      </div>

                      <div className="space-y-2">
                        <Label>Giá nhập</Label>
                        <CurrencyInput
                          min={0}
                          value={item.unitCost === "" ? "" : Number(item.unitCost)}
                          onChange={(v) =>
                            updateDraftLine(item.rowId, (current) => ({
                              ...current,
                              unitCost: v === undefined ? "" : String(v),
                            }))
                          }
                        />
                        <p className="text-xs text-muted-foreground">{formatCurrency(rowSubtotal)}</p>
                      </div>

                      <div className="flex items-end justify-end">
                        <Button type="button" variant="ghost" onClick={() => removeDraftLine(item.rowId)}>
                          Xóa dòng
                        </Button>
                      </div>
                    </div>
                  );
                })}

                {fieldErrors.items ? <p className="text-xs text-destructive">{fieldErrors.items}</p> : null}

                <div className="flex items-center justify-between rounded-2xl border border-dashed border-border/70 bg-muted/20 px-4 py-3">
                  <p className="text-sm text-muted-foreground">
                    {supplierId === "none"
                      ? "Chọn nhà cung cấp để chỉ hiện những sản phẩm đang liên kết."
                      : `Có ${availableProducts.length} sản phẩm khả dụng cho nhà cung cấp này.`}
                  </p>
                  <p className="text-sm font-semibold">Tổng vốn dự kiến: {formatCurrency(draftSubtotal)}</p>
                </div>
              </CardContent>
            </Card>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={createMutation.isPending || !canCreatePurchaseOrders}>
                {createMutation.isPending ? "Đang tạo..." : "Lưu phiếu nhập"}
              </Button>
            </DialogFooter>
          </form>
        </SafeDialogContent>
      </Dialog>
    </div>
  );
}

function PurchaseOrderDetailCard({
  purchaseOrder,
  canUpdate,
  isReceiving,
  isCancelling,
  onClose,
  onReceive,
  onCancel,
}: {
  purchaseOrder: PurchaseOrderDetail;
  canUpdate: boolean;
  isReceiving: boolean;
  isCancelling: boolean;
  onClose: () => void;
  onReceive: () => void;
  onCancel: () => void;
}) {
  return (
    <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
      <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-lg">{purchaseOrder.purchaseNumber}</CardTitle>
            {getStatusBadge(purchaseOrder)}
          </div>
          <p className="text-sm leading-6 text-muted-foreground">
            {purchaseOrder.supplier.name}
            {purchaseOrder.supplier.code ? ` • ${purchaseOrder.supplier.code}` : ""}
            {purchaseOrder.supplier.contactPerson ? ` • ${purchaseOrder.supplier.contactPerson}` : ""}
          </p>
          <p className="text-sm leading-6 text-muted-foreground">
            {purchaseOrder.notes || "Không có ghi chú"} • Tạo lúc {formatDateTime(purchaseOrder.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={onClose}>
            Đóng chi tiết
          </Button>
          {purchaseOrder.status === "draft" ? (
            <>
              <Button variant="outline" onClick={onCancel} disabled={!canUpdate || isReceiving || isCancelling}>
                {isCancelling ? "Đang hủy..." : "Hủy phiếu"}
              </Button>
              <Button onClick={onReceive} disabled={!canUpdate || isReceiving || isCancelling}>
                {isReceiving ? "Đang nhận hàng..." : "Nhận hàng"}
              </Button>
            </>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-4">
          <PurchaseSummaryCard
            label="Mặt hàng"
            value={String(purchaseOrder.itemCount)}
            hint="Số dòng sản phẩm trong phiếu nhập"
          />
          <PurchaseSummaryCard
            label="Tổng vốn"
            value={formatCurrency(purchaseOrder.totalCost)}
            hint="Giá trị vốn dự kiến hoặc đã nhập"
          />
          <PurchaseSummaryCard
            label="Đã ghi chi phí"
            value={purchaseOrder.expenseRecord ? formatCurrency(purchaseOrder.expenseRecord.amount) : "-"}
            hint={
              purchaseOrder.expenseRecord?.completedDate
                ? `Hoàn tất ${formatDateOnly(purchaseOrder.expenseRecord.completedDate)}`
                : "Chi phí sẽ được ghi khi nhận hàng"
            }
          />
          <PurchaseSummaryCard
            label="Trạng thái kho"
            value={purchaseOrder.receivedAt ? "Đã nhập kho" : "Chưa nhập kho"}
            hint={
              purchaseOrder.receivedAt
                ? `Nhận lúc ${formatDateTime(purchaseOrder.receivedAt)}`
                : purchaseOrder.cancelledAt
                  ? `Đã hủy lúc ${formatDateTime(purchaseOrder.cancelledAt)}`
                  : "Phiếu đang chờ xác nhận nhận hàng"
            }
          />
        </div>

        <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Thông tin nhà cung cấp</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <InfoRow label="Tên" value={purchaseOrder.supplier.name} />
              <InfoRow label="Mã NCC" value={purchaseOrder.supplier.code ?? "-"} />
              <InfoRow label="Người liên hệ" value={purchaseOrder.supplier.contactPerson ?? "-"} />
              <InfoRow label="Số điện thoại" value={purchaseOrder.supplier.phone ?? "-"} />
              <InfoRow label="Email" value={purchaseOrder.supplier.email ?? "-"} />
              <InfoRow label="Địa chỉ" value={purchaseOrder.supplier.address ?? "-"} />
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Dòng hàng nhập</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-2xl border border-border/70">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Sản phẩm</TableHead>
                      <TableHead className="text-right">Số lượng</TableHead>
                      <TableHead className="text-right">Giá nhập</TableHead>
                      <TableHead className="text-right">Thành tiền</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {purchaseOrder.items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="space-y-1">
                            <p className="font-medium">{item.productName}</p>
                            <p className="text-sm text-muted-foreground">
                              {item.productSku || "Không có SKU"}
                              {item.productUnit ? ` • ${item.productUnit}` : ""}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">{item.quantity}</TableCell>
                        <TableCell className="text-right">{formatCurrency(item.unitCost)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(item.subtotal)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </CardContent>
    </Card>
  );
}

function PurchaseMetricCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Truck;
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

function PurchaseSummaryCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="border-border/70">
      <CardContent className="space-y-2 p-5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tracking-tight">{value}</p>
        <p className="text-sm leading-6 text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/60 pb-3 last:border-b-0 last:pb-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

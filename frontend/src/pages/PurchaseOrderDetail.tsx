import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { IntegerInput } from "@/components/integer-input";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  cancelPurchaseOrder,
  getApiErrorMessage,
  getPurchaseOrderById,
  markPurchaseOrderOrdered,
  receivePurchaseOrder,
} from "@/lib/api-client";
import { formatCurrency, formatDateOnly, formatDateTime } from "@/lib/order-ui";
import { showError, showSuccess } from "@/lib/toast-helpers";

function PurchaseOrderDetailSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-24 rounded-3xl" />
      <div className="grid gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={`po-detail-metric-${index}`} className="h-24 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Skeleton className="h-[280px] rounded-2xl" />
        <Skeleton className="h-[280px] rounded-2xl" />
      </div>
      <Skeleton className="h-[280px] rounded-2xl" />
    </div>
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

function getStatusBadge(po: {
  status: "draft" | "ordered" | "partially_received" | "received" | "cancelled";
}) {
  if (po.status === "received") {
    return <Badge className="bg-emerald-600 hover:bg-emerald-600">Đã nhận đủ</Badge>;
  }

  if (po.status === "partially_received") {
    return (
      <Badge className="bg-amber-500 text-amber-950 hover:bg-amber-500">
        Nhận một phần
      </Badge>
    );
  }

  if (po.status === "ordered") {
    return <Badge className="bg-sky-600 hover:bg-sky-600">Đã đặt hàng</Badge>;
  }

  if (po.status === "cancelled") {
    return <Badge variant="destructive">Đã hủy</Badge>;
  }

  return <Badge variant="secondary">Bản nháp</Badge>;
}

export default function PurchaseOrderDetailPage() {
  const { purchaseOrderId } = useParams();
  const { context, isPending } = useApiContext();
  const queryClient = useQueryClient();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canUpdatePurchaseOrders = can("purchaseOrder", "update");
  const [receiptInputs, setReceiptInputs] = useState<Record<string, string>>({});

  const detailQuery = useQuery({
    queryKey: ["purchase-order-detail", context?.organizationId, purchaseOrderId],
    queryFn: async () => {
      if (!context || !purchaseOrderId) {
        throw new Error("Missing purchase order context");
      }

      return getPurchaseOrderById(context, purchaseOrderId);
    },
    enabled: Boolean(context && purchaseOrderId),
  });

  const purchaseOrder = detailQuery.data;

  useEffect(() => {
    if (!purchaseOrder) {
      return;
    }

    setReceiptInputs(
      Object.fromEntries(
        purchaseOrder.items
          .filter((item) => item.pendingQuantity > 0)
          .map((item) => [item.id, String(item.pendingQuantity)]),
      ),
    );
  }, [purchaseOrder]);

  async function invalidatePurchaseOrderViews(id: string) {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["purchase-orders", context?.organizationId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["purchase-order-detail", context?.organizationId, id],
      }),
      queryClient.invalidateQueries({ queryKey: ["products", context?.organizationId] }),
      queryClient.invalidateQueries({
        queryKey: ["stock-products", context?.organizationId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["stock-transactions", context?.organizationId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["supplier-detail", context?.organizationId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["cashflow-summary", context?.organizationId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["cashflow-expenses", context?.organizationId],
      }),
    ]);
  }

  const orderMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      return markPurchaseOrderOrdered(context, id);
    },
    onSuccess: async (data) => {
      showSuccess("Đã chuyển phiếu sang trạng thái đặt hàng");
      await invalidatePurchaseOrderViews(data.id);
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const receiveMutation = useMutation({
    mutationFn: async (
      payload:
        | {
            id: string;
            items?: Array<{
              itemId: string;
              quantity: number;
            }>;
          }
        | undefined,
    ) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      if (!payload) {
        throw new Error("Missing receive payload");
      }

      return receivePurchaseOrder(context, payload.id, payload.items ? { items: payload.items } : undefined);
    },
    onSuccess: async (data) => {
      showSuccess(
        data.status === "received"
          ? "Đã nhận đủ hàng và hoàn tất phiếu nhập"
          : "Đã ghi nhận một phần hàng vào kho",
      );
      await invalidatePurchaseOrderViews(data.id);
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      return cancelPurchaseOrder(context, id);
    },
    onSuccess: async (data) => {
      showSuccess("Đã hủy phiếu nhập");
      await invalidatePurchaseOrderViews(data.id);
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const canReceive =
    purchaseOrder &&
    purchaseOrder.status !== "received" &&
    purchaseOrder.status !== "cancelled";
  const canCancel =
    purchaseOrder &&
    (purchaseOrder.status === "draft" || purchaseOrder.status === "ordered");
  const hasPendingItems = useMemo(
    () => (purchaseOrder?.items ?? []).some((item) => item.pendingQuantity > 0),
    [purchaseOrder],
  );

  function updateReceiptInput(itemId: string, value: number | undefined) {
    setReceiptInputs((current) => ({
      ...current,
      [itemId]: value === undefined ? "" : String(value),
    }));
  }

  function resetReceiptInputsToRemaining() {
    if (!purchaseOrder) {
      return;
    }

    setReceiptInputs(
      Object.fromEntries(
        purchaseOrder.items
          .filter((item) => item.pendingQuantity > 0)
          .map((item) => [item.id, String(item.pendingQuantity)]),
      ),
    );
  }

  function handleReceivePartial() {
    if (!purchaseOrder) {
      return;
    }

    const items = purchaseOrder.items
      .map((item) => ({
        itemId: item.id,
        quantity: Number(receiptInputs[item.id] ?? 0),
        pendingQuantity: item.pendingQuantity,
      }))
      .filter((item) => Number.isFinite(item.quantity) && item.quantity > 0);

    if (items.length === 0) {
      showError("Hãy nhập ít nhất một số lượng cần nhận.");
      return;
    }

    const invalidItem = items.find((item) => item.quantity > item.pendingQuantity);
    if (invalidItem) {
      showError("Có dòng hàng đang nhập vượt quá số lượng còn lại.");
      return;
    }

    receiveMutation.mutate({
      id: purchaseOrder.id,
      items: items.map((item) => ({
        itemId: item.itemId,
        quantity: item.quantity,
      })),
    });
  }

  if (isPending || accessPending || detailQuery.isLoading) {
    return <PurchaseOrderDetailSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Thiếu ngữ cảnh không gian làm việc"
        message="Vui lòng chọn tổ chức trước."
        className="mt-4"
      />
    );
  }

  if (detailQuery.isError || !purchaseOrder) {
    return (
      <StatePanel
        tone="danger"
        title="Không tìm thấy phiếu nhập"
        message={
          detailQuery.isError
            ? getApiErrorMessage(detailQuery.error)
            : "Thông tin phiếu nhập không khả dụng."
        }
        className="mt-4"
      />
    );
  }

  const isBusy =
    orderMutation.isPending || receiveMutation.isPending || cancelMutation.isPending;

  return (
    <div className="space-y-4 py-4">
      <PageBreadcrumb
        items={[
          { label: "Phiếu nhập hàng", to: "/purchase-orders" },
          { label: purchaseOrder.purchaseNumber },
        ]}
      />

      <PageHeader
        eyebrow="Mua hàng"
        title={purchaseOrder.purchaseNumber}
        description={`Nhà cung cấp: ${purchaseOrder.supplier.name}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline">
              <Link to="/purchase-orders">
                <ArrowLeft className="mr-2 size-4" />
                Quay lại
              </Link>
            </Button>

            {purchaseOrder.status === "draft" ? (
              <Button
                variant="outline"
                onClick={() => orderMutation.mutate(purchaseOrder.id)}
                disabled={!canUpdatePurchaseOrders || isBusy}
              >
                {orderMutation.isPending ? "Đang cập nhật..." : "Đánh dấu đã đặt"}
              </Button>
            ) : null}

            {canCancel ? (
              <Button
                variant="outline"
                onClick={() => cancelMutation.mutate(purchaseOrder.id)}
                disabled={!canUpdatePurchaseOrders || isBusy}
              >
                {cancelMutation.isPending ? "Đang hủy..." : "Hủy phiếu"}
              </Button>
            ) : null}

            {canReceive && hasPendingItems ? (
              <Button
                onClick={() => receiveMutation.mutate({ id: purchaseOrder.id })}
                disabled={!canUpdatePurchaseOrders || isBusy}
              >
                {receiveMutation.isPending ? "Đang nhận hàng..." : "Nhận toàn bộ còn lại"}
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-4">
        <PurchaseSummaryCard
          label="Mặt hàng"
          value={String(purchaseOrder.itemCount)}
          hint="Số dòng sản phẩm trong phiếu nhập"
        />
        <PurchaseSummaryCard
          label="Tổng vốn"
          value={formatCurrency(purchaseOrder.totalCost)}
          hint="Giá trị vốn dự kiến của toàn bộ phiếu"
        />
        <PurchaseSummaryCard
          label="Tiến độ nhập"
          value={`${purchaseOrder.totalReceivedQuantity}/${purchaseOrder.totalQuantity}`}
          hint={`Còn ${purchaseOrder.pendingQuantity} đơn vị chưa nhận`}
        />
        <PurchaseSummaryCard
          label="Chi phí đã ghi nhận"
          value={
            purchaseOrder.expenseRecord
              ? formatCurrency(purchaseOrder.expenseRecord.amount)
              : "-"
          }
          hint={
            purchaseOrder.expenseRecord?.completedDate
              ? `Hoàn tất ${formatDateOnly(purchaseOrder.expenseRecord.completedDate)}`
              : purchaseOrder.expenseRecord
                ? "Đã ghi nhận một phần chi phí nhập hàng"
                : "Chưa phát sinh ghi nhận chi phí"
          }
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Thông tin chứng từ</CardTitle>
              {getStatusBadge(purchaseOrder)}
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <InfoRow label="Nhà cung cấp" value={purchaseOrder.supplier.name} />
            <InfoRow label="Mã NCC" value={purchaseOrder.supplier.code ?? "-"} />
            <InfoRow
              label="Người liên hệ"
              value={purchaseOrder.supplier.contactPerson ?? "-"}
            />
            <InfoRow label="Số điện thoại" value={purchaseOrder.supplier.phone ?? "-"} />
            <InfoRow label="Email" value={purchaseOrder.supplier.email ?? "-"} />
            <InfoRow label="Địa chỉ" value={purchaseOrder.supplier.address ?? "-"} />
            <InfoRow
              label="Ngày tạo"
              value={formatDateTime(purchaseOrder.createdAt)}
            />
            <InfoRow
              label="Đặt hàng lúc"
              value={purchaseOrder.orderedAt ? formatDateTime(purchaseOrder.orderedAt) : "-"}
            />
            <InfoRow
              label="Nhận đủ lúc"
              value={purchaseOrder.receivedAt ? formatDateTime(purchaseOrder.receivedAt) : "-"}
            />
            <InfoRow
              label="Hủy lúc"
              value={purchaseOrder.cancelledAt ? formatDateTime(purchaseOrder.cancelledAt) : "-"}
            />
            {purchaseOrder.notes ? (
              <div className="pt-2">
                <p className="text-xs uppercase text-muted-foreground">
                  Ghi chú phiếu nhập
                </p>
                <p className="mt-1 text-sm font-medium">{purchaseOrder.notes}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Tóm tắt luồng mua hàng</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <InfoRow
              label="Trạng thái hiện tại"
              value={
                purchaseOrder.status === "draft"
                  ? "Bản nháp"
                  : purchaseOrder.status === "ordered"
                    ? "Đã đặt hàng"
                    : purchaseOrder.status === "partially_received"
                      ? "Nhận một phần"
                      : purchaseOrder.status === "received"
                        ? "Đã nhận đủ"
                        : "Đã hủy"
              }
            />
            <InfoRow
              label="Tổng số lượng đặt"
              value={String(purchaseOrder.totalQuantity)}
            />
            <InfoRow
              label="Đã nhận vào kho"
              value={String(purchaseOrder.totalReceivedQuantity)}
            />
            <InfoRow
              label="Còn chờ nhận"
              value={String(purchaseOrder.pendingQuantity)}
            />
            <InfoRow
              label="Chi phí hiện đã ghi"
              value={
                purchaseOrder.expenseRecord
                  ? formatCurrency(purchaseOrder.expenseRecord.amount)
                  : "-"
              }
            />
            <p className="rounded-2xl border border-dashed border-border/70 bg-muted/20 px-4 py-3 text-sm leading-6 text-muted-foreground">
              Phiếu nhập giờ hỗ trợ đi theo vòng đời mua hàng rõ hơn:
              từ bản nháp, đánh dấu đã đặt, nhận một phần rồi mới hoàn tất nhận đủ.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Dòng hàng nhập</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-2xl border border-border/70">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sản phẩm</TableHead>
                  <TableHead className="text-right">Đặt</TableHead>
                  <TableHead className="text-right">Đã nhận</TableHead>
                  <TableHead className="text-right">Còn lại</TableHead>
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
                    <TableCell className="text-right font-medium">
                      {item.quantity}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {item.receivedQuantity}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {item.pendingQuantity}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(item.unitCost)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(item.subtotal)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {canReceive && hasPendingItems ? (
        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Nhận hàng từng phần</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-6 text-muted-foreground">
              Nhập số lượng thực tế đã về kho cho từng dòng hàng. Nếu muốn nhập hết,
              bạn có thể dùng nút <span className="font-medium">Nhận toàn bộ còn lại</span>.
            </p>

            <div className="grid gap-4">
              {purchaseOrder.items
                .filter((item) => item.pendingQuantity > 0)
                .map((item) => (
                  <div
                    key={item.id}
                    className="grid gap-3 rounded-2xl border border-border/70 p-4 md:grid-cols-[minmax(0,1.5fr)_120px_160px]"
                  >
                    <div className="space-y-1">
                      <p className="font-medium">{item.productName}</p>
                      <p className="text-sm text-muted-foreground">
                        Còn lại {item.pendingQuantity}
                        {item.productUnit ? ` ${item.productUnit}` : ""} • Giá nhập{" "}
                        {formatCurrency(item.unitCost)}
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label>Số lượng nhận</Label>
                      <IntegerInput
                        min={0}
                        max={item.pendingQuantity}
                        value={
                          receiptInputs[item.id] === ""
                            ? ""
                            : Number(receiptInputs[item.id] ?? item.pendingQuantity)
                        }
                        onChange={(value) => updateReceiptInput(item.id, value)}
                      />
                    </div>
                    <div className="flex items-end justify-end text-sm text-muted-foreground">
                      Giá trị nhận:{" "}
                      <span className="ml-1 font-medium text-foreground">
                        {formatCurrency(
                          (Number(receiptInputs[item.id] ?? 0) || 0) * item.unitCost,
                        )}
                      </span>
                    </div>
                  </div>
                ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={resetReceiptInputsToRemaining}
                disabled={isBusy}
              >
                Điền lại số còn thiếu
              </Button>
              <Button
                type="button"
                onClick={handleReceivePartial}
                disabled={!canUpdatePurchaseOrders || isBusy}
              >
                {receiveMutation.isPending ? "Đang ghi nhận..." : "Ghi nhận số lượng nhập"}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

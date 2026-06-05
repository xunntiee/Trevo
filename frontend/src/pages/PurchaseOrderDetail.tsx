import { ArrowLeft } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  getPurchaseOrderById,
  getApiErrorMessage,
  receivePurchaseOrder,
  cancelPurchaseOrder,
} from "@/lib/api-client";
import { formatCurrency, formatDateTime, formatDateOnly } from "@/lib/order-ui";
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
        <Skeleton className="h-[250px] rounded-2xl" />
        <Skeleton className="h-[250px] rounded-2xl" />
      </div>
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

function getStatusBadge(po: { status: string; receivedAt: string | null; cancelledAt: string | null }) {
  if (po.status === "cancelled" || po.cancelledAt) {
    return <Badge variant="destructive">Đã hủy</Badge>;
  }
  if (po.status === "received" || po.receivedAt) {
    return <Badge variant="default" className="bg-emerald-600 hover:bg-emerald-600">Đã nhận hàng</Badge>;
  }
  return <Badge variant="secondary">Bản nháp</Badge>;
}

export default function PurchaseOrderDetailPage() {
  const { purchaseOrderId } = useParams();
  const { context, isPending } = useApiContext();
  const queryClient = useQueryClient();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canUpdatePurchaseOrders = can("stock", "update");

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

  const receiveMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return receivePurchaseOrder(context, id);
    },
    onSuccess: async (data) => {
      showSuccess("Đã nhận hàng và nhập kho");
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
    mutationFn: async (id: string) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return cancelPurchaseOrder(context, id);
    },
    onSuccess: async (data) => {
      showSuccess("Đã hủy phiếu nhập");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["purchase-orders", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["purchase-order-detail", context?.organizationId, data.id] }),
      ]);
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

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

  if (detailQuery.isError || !detailQuery.data) {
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

  const purchaseOrder = detailQuery.data;

  return (
    <div className="space-y-4 py-4">
      <PageBreadcrumb
        items={[
          { label: "Phiếu nhập hàng", to: "/purchase-orders" },
          { label: purchaseOrder.purchaseNumber },
        ]}
      />
      <PageHeader
        eyebrow="Chi tiết phiếu nhập hàng"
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
              <>
                <Button
                  variant="outline"
                  onClick={() => cancelMutation.mutate(purchaseOrder.id)}
                  disabled={!canUpdatePurchaseOrders || receiveMutation.isPending || cancelMutation.isPending}
                >
                  {cancelMutation.isPending ? "Đang hủy..." : "Hủy phiếu"}
                </Button>
                <Button
                  onClick={() => receiveMutation.mutate(purchaseOrder.id)}
                  disabled={!canUpdatePurchaseOrders || receiveMutation.isPending || cancelMutation.isPending}
                >
                  {receiveMutation.isPending ? "Đang nhận hàng..." : "Nhận hàng"}
                </Button>
              </>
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
        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Thông tin nhà cung cấp</CardTitle>
              {getStatusBadge(purchaseOrder)}
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <InfoRow label="Tên" value={purchaseOrder.supplier.name} />
            <InfoRow label="Mã NCC" value={purchaseOrder.supplier.code ?? "-"} />
            <InfoRow label="Người liên hệ" value={purchaseOrder.supplier.contactPerson ?? "-"} />
            <InfoRow label="Số điện thoại" value={purchaseOrder.supplier.phone ?? "-"} />
            <InfoRow label="Email" value={purchaseOrder.supplier.email ?? "-"} />
            <InfoRow label="Địa chỉ" value={purchaseOrder.supplier.address ?? "-"} />
            {purchaseOrder.notes ? (
              <div className="pt-2">
                <p className="text-xs text-muted-foreground uppercase">Ghi chú phiếu nhập</p>
                <p className="mt-1 text-sm font-medium">{purchaseOrder.notes}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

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
    </div>
  );
}

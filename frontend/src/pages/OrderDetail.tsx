import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Printer, RefreshCw, UserRound } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  getApiErrorMessage,
  getOrderDetail,
  type OrderDetail,
  returnOrder,
  updateOrderStatus,
  listWorkspaceMembers,
} from "@/lib/api-client";
import {
  formatCurrency,
  formatDateTime,
  getCustomerLabel,
  parseAuditPayload,
  parseDeliveryInfo,
} from "@/lib/order-ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

type OrderStatus = OrderDetail["status"];
type PaymentStatus = OrderDetail["paymentStatus"];
type ShippingStatus = OrderDetail["shippingStatus"];

const orderStatuses: OrderStatus[] = ["draft", "pending", "confirmed", "completed", "cancelled"];
const paymentStatuses: PaymentStatus[] = ["pending", "paid", "failed", "refunded"];
const shippingStatuses: ShippingStatus[] = [
  "pending",
  "shipping",
  "completed",
  "cancelled",
  "returned",
];

const orderStatusLabels: Record<string, string> = {
  draft: "Nháp",
  pending: "Chờ xử lý",
  confirmed: "Đã xác nhận",
  completed: "Hoàn thành",
  cancelled: "Đã huỷ",
};

const paymentStatusLabels: Record<string, string> = {
  pending: "Chờ xử lý",
  paid: "Đã thanh toán",
  failed: "Thất bại",
  refunded: "Đã hoàn tiền",
};

const shippingStatusLabels: Record<string, string> = {
  pending: "Chờ xử lý",
  shipping: "Đang giao",
  completed: "Hoàn thành",
  cancelled: "Đã huỷ",
  returned: "Đã trả hàng",
};

function describeTimelineEntry(entry: OrderDetail["timeline"][number]) {
  const before = parseAuditPayload(entry.beforeData);
  const after = parseAuditPayload(entry.afterData);

  if (entry.action === "order.status_changed") {
    return {
      title: "Đã cập nhật trạng thái đơn hàng",
      description: `${String(before?.status ?? "unknown")} -> ${String(after?.status ?? "unknown")}, thanh toán ${String(before?.paymentStatus ?? "unknown")} -> ${String(after?.paymentStatus ?? "unknown")}, vận chuyển ${String(before?.shippingStatus ?? "unknown")} -> ${String(after?.shippingStatus ?? "unknown")}`,
    };
  }

  if (entry.action === "order.returned") {
    return {
      title: "Đã trả hàng",
      description: `Thanh toán ${String(before?.paymentStatus ?? "unknown")} -> ${String(after?.paymentStatus ?? "unknown")}, vận chuyển ${String(before?.shippingStatus ?? "unknown")} -> ${String(after?.shippingStatus ?? "unknown")}. Lý do: ${String(after?.refundReason ?? "-")}`,
    };
  }

  return {
    title: entry.action,
    description: "Đã thay đổi trạng thái",
  };
}

function InfoBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border/70 bg-muted/10 p-4">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      <p className="mt-2 text-sm font-medium">{value}</p>
    </div>
  );
}

function OrderDetailSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-36 rounded-3xl" />
      <div className="grid gap-4 xl:grid-cols-[1.6fr_0.95fr]">
        <div className="space-y-4">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

export default function OrderDetailPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { orderId } = useParams();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canViewOrders = can("order", "view");
  const canUpdateOrders = can("order", "update");

  const [status, setStatus] = useState<OrderStatus>("pending");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("pending");
  const [shippingStatus, setShippingStatus] = useState<ShippingStatus>("pending");
  const [notes, setNotes] = useState("");
  const [returnReason, setReturnReason] = useState("");

  const detailQuery = useQuery({
    queryKey: ["order-detail", context?.organizationId, orderId],
    queryFn: async () => {
      if (!context || !orderId) {
        throw new Error("Thiếu ngữ cảnh đơn hàng");
      }
      return getOrderDetail(context, orderId);
    },
    enabled: Boolean(context && orderId && canViewOrders),
  });

  const order = detailQuery.data;

  const membersQuery = useQuery({
    queryKey: ["workspace-members", context?.organizationId, "summary"],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listWorkspaceMembers(context);
    },
    enabled: Boolean(context),
  });

  const creatorName = useMemo(() => {
    if (!order?.createdBy) return "Hệ thống";
    const found = (membersQuery.data ?? []).find(
      (m) => m.userId === order.createdBy || m.memberId === order.createdBy
    );
    return found ? found.name : order.createdBy;
  }, [order, membersQuery.data]);

  const deliveryInfo = useMemo(
    () => parseDeliveryInfo(order?.deliveryInfo ?? null),
    [order?.deliveryInfo],
  );

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!context || !orderId) {
        throw new Error("Thiếu ngữ cảnh đơn hàng");
      }

      return updateOrderStatus(context, orderId, {
        status,
        paymentStatus,
        shippingStatus,
        notes: notes.trim() || null,
      });
    },
    onSuccess: async (updated) => {
      showSuccess(`Đã cập nhật ${updated.orderNumber}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orders", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["order-detail", context?.organizationId, orderId] }),
      ]);
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const returnMutation = useMutation({
    mutationFn: async () => {
      if (!context || !orderId) {
        throw new Error("Thiếu ngữ cảnh đơn hàng");
      }

      return returnOrder(context, orderId, {
        reason: returnReason.trim(),
      });
    },
    onSuccess: async (updated) => {
      showSuccess(`Đã trả hàng cho ${updated.orderNumber}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orders", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["order-detail", context?.organizationId, orderId] }),
      ]);
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const [prevOrderId, setPrevOrderId] = useState<string | undefined>(undefined);
  if (order && order.id !== prevOrderId) {
    setStatus(order.status);
    setPaymentStatus(order.paymentStatus);
    setShippingStatus(order.shippingStatus);
    setNotes(order.notes ?? "");
    setReturnReason(order.refundReason ?? "");
    setPrevOrderId(order.id);
  }

  const canReturnOrder = Boolean(
    canUpdateOrders &&
      order &&
      order.shippingStatus !== "returned" &&
      order.shippingStatus !== "cancelled" &&
      order.status !== "cancelled" &&
      (order.paymentStatus === "paid" ||
        order.shippingStatus === "shipping" ||
        order.shippingStatus === "completed" ||
        order.status === "completed")
  );

  if (isPending || accessPending || detailQuery.isLoading) {
    return <OrderDetailSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Thiếu ngữ cảnh không gian làm việc"
        message="Vui lòng chọn tổ chức trước khi xem chi tiết đơn hàng."
        className="mt-4"
      />
    );
  }

  if (!canViewOrders) {
    return (
      <StatePanel
        tone="danger"
        title="Không có quyền xem đơn hàng"
        message="Vai trò hiện tại chưa được cấp quyền xem chi tiết đơn hàng."
        className="mt-4"
      />
    );
  }

  if (detailQuery.isError || !order) {
    return (
      <StatePanel
        tone="danger"
        title="Không tìm thấy đơn hàng"
        message={
          detailQuery.isError
            ? getApiErrorMessage(detailQuery.error)
            : "Đơn hàng không tồn tại."
        }
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageBreadcrumb
        items={[
          { label: "Đơn hàng", to: "/orders" },
          { label: order.orderNumber },
        ]}
      />
      <PageHeader
        eyebrow="Chi tiết đơn hàng"
        title={order.orderNumber}
        description={`Tạo ngày ${formatDateTime(order.createdAt)}. Xem toàn bộ thông tin đơn hàng, cập nhật trạng thái và in hóa đơn.`}
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/orders">
                <ArrowLeft className="mr-2 size-4" />
                Quay lại
              </Link>
            </Button>
            <Button variant="outline" onClick={() => detailQuery.refetch()} disabled={detailQuery.isFetching}>
              <RefreshCw className="mr-2 size-4" />
              Làm mới
            </Button>
            <Button variant="outline" onClick={() => navigate(`/orders/${order.id}/print`)}>
              <Printer className="mr-2 size-4" />
              In hóa đơn
            </Button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1.6fr_0.95fr]">
        <div className="space-y-4">
          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Tóm tắt đơn hàng</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
              <InfoBlock label="Khách hàng" value={getCustomerLabel(order)} />
              <InfoBlock label="Phương thức thanh toán" value={order.paymentMethod || "Chưa xác định"} />
              <InfoBlock label="Tạm tính" value={formatCurrency(order.subtotal)} />
              <InfoBlock label="Tổng cộng" value={formatCurrency(order.total)} />
              <InfoBlock label="VAT (10%)" value={formatCurrency(order.taxTotal)} />
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Sản phẩm đặt hàng</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-2xl border border-border/70">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Sản phẩm</TableHead>
                      <TableHead className="text-right">Số lượng</TableHead>
                      <TableHead className="text-right">Đơn giá</TableHead>
                      <TableHead className="text-right">Thành tiền</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {order.items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.productName}</TableCell>
                        <TableCell className="text-right">{item.quantity}</TableCell>
                        <TableCell className="text-right">{formatCurrency(item.unitPrice)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(item.subtotal)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="mt-4 grid gap-2 rounded-2xl border border-border/70 bg-muted/10 p-4 text-sm md:grid-cols-2">
                <SummaryText
                  label="Khuyến mãi"
                  value={
                    order.promotionCode
                      ? `${order.promotionName || order.promotionCode} (${order.promotionCode})`
                      : "-"
                  }
                />
                <SummaryText label="Giảm giá" value={formatCurrency(order.discountAmount)} />
                <SummaryText label="Phí giao hàng" value={formatCurrency(order.shippingFee)} />
                <SummaryText label="Lý do trả/hoàn" value={order.refundReason || "-"} />
                <SummaryText label="Người tạo" value={creatorName} />
                <SummaryText label="Cập nhật lúc" value={formatDateTime(order.updatedAt)} />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Khách hàng và giao hàng</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              <InfoBlock
                label="Tên khách hàng"
                value={
                  order.customer?.name
                    ? order.customer.deletedAt
                      ? `${order.customer.name} (đã xóa)`
                      : order.customer.name
                    : getCustomerLabel(order)
                }
              />
              <InfoBlock label="Số điện thoại" value={order.customer?.phone || deliveryInfo?.recipientPhone || "-"} />
              <InfoBlock label="Email khách hàng" value={order.customer?.email || "-"} />
              <InfoBlock label="Địa chỉ khách hàng" value={order.customer?.address || deliveryInfo?.recipientAddress || "-"} />
              <InfoBlock label="Người nhận" value={deliveryInfo?.recipientName || "-"} />
              <InfoBlock
                label="Ngày giao dự kiến"
                value={deliveryInfo?.expectedDeliveryAt ? formatDateTime(deliveryInfo.expectedDeliveryAt) : "-"}
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Quản lý trạng thái</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <StatusPill value={order.status} />
                <StatusPill value={order.paymentStatus} />
                <StatusPill value={order.shippingStatus} />
              </div>

              <div className="space-y-2">
                <Label>Trạng thái đơn hàng</Label>
                <Select value={status} onValueChange={(value) => setStatus(value as OrderStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {orderStatuses.map((item) => (
                      <SelectItem key={item} value={item}>
                        {orderStatusLabels[item] ?? item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Trạng thái thanh toán</Label>
                <Select value={paymentStatus} onValueChange={(value) => setPaymentStatus(value as PaymentStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {paymentStatuses.map((item) => (
                      <SelectItem key={item} value={item}>
                        {paymentStatusLabels[item] ?? item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Trạng thái vận chuyển</Label>
                <Select value={shippingStatus} onValueChange={(value) => setShippingStatus(value as ShippingStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {shippingStatuses.map((item) => (
                      <SelectItem key={item} value={item}>
                        {shippingStatusLabels[item] ?? item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="order-notes">Ghi chú nội bộ</Label>
                <Textarea
                  id="order-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Nhập lý do thay đổi trạng thái"
                />
              </div>

              <Button
                className="w-full"
                onClick={() => updateMutation.mutate()}
                disabled={updateMutation.isPending || !canUpdateOrders}
              >
                {updateMutation.isPending ? "Đang lưu..." : "Lưu cập nhật"}
              </Button>

              <div className="rounded-2xl border border-border/70 bg-muted/10 p-4">
                <div className="space-y-2">
                  <Label htmlFor="order-return-reason">Lý do trả hàng</Label>
                  <Textarea
                    id="order-return-reason"
                    value={returnReason}
                    onChange={(event) => setReturnReason(event.target.value)}
                    placeholder="Nhập lý do trả hàng / hoàn tiền"
                    disabled={!canReturnOrder || returnMutation.isPending}
                  />
                </div>
                <Button
                  variant="destructive"
                  className="mt-3 w-full"
                  onClick={() => returnMutation.mutate()}
                  disabled={
                    !canReturnOrder ||
                    returnMutation.isPending ||
                    returnReason.trim().length < 3
                  }
                >
                  {returnMutation.isPending ? "Đang xử lý trả hàng..." : "Trả hàng"}
                </Button>
              </div>
           </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Phân công</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-3 rounded-2xl border border-border/70 p-4">
                <div className="rounded-full bg-muted p-2">
                  <UserRound className="size-4" />
                </div>
                <div className="space-y-1">
                  <p className="font-medium">{order.assignedMember?.name || "Chưa phân công"}</p>
                  <p className="text-sm text-muted-foreground">
                    {order.assignedMember?.email || "Không có email phụ trách"}
                  </p>
                  <StatusPill value={order.assignedMember?.role || "pending"} label={order.assignedMember?.role || "Không có vai trò"} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Lịch sử</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-2xl border border-border/70 p-4">
                <p className="font-medium">Đơn hàng đã tạo</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatDateTime(order.createdAt)} bởi {creatorName}
                </p>
              </div>
              {order.timeline.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border/70 p-4 text-sm text-muted-foreground">
                  Chưa có thay đổi trạng thái.
                </div>
              ) : (
                order.timeline.map((entry) => {
                  const content = describeTimelineEntry(entry);
                  return (
                    <div key={entry.id} className="rounded-2xl border border-border/70 p-4">
                      <p className="font-medium">{content.title}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{content.description}</p>
                      <p className="mt-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                        {entry.actorName || entry.actorUserId || "Hệ thống"} - {formatDateTime(entry.createdAt)}
                      </p>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SummaryText({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}




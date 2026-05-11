import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Printer, RefreshCw, UserRound } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import { getApiErrorMessage, getOrderDetail, type OrderDetail, updateOrderStatus } from "@/lib/api-client";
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

function describeTimelineEntry(entry: OrderDetail["timeline"][number]) {
  const before = parseAuditPayload(entry.beforeData);
  const after = parseAuditPayload(entry.afterData);

  if (entry.action === "order.status_changed") {
    return {
      title: "Order status updated",
      description: `${String(before?.status ?? "unknown")} -> ${String(after?.status ?? "unknown")}, payment ${String(before?.paymentStatus ?? "unknown")} -> ${String(after?.paymentStatus ?? "unknown")}, shipping ${String(before?.shippingStatus ?? "unknown")} -> ${String(after?.shippingStatus ?? "unknown")}`,
    };
  }

  return {
    title: entry.action,
    description: "State changed",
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

  const detailQuery = useQuery({
    queryKey: ["order-detail", context?.organizationId, orderId],
    queryFn: async () => {
      if (!context || !orderId) {
        throw new Error("Missing order context");
      }
      return getOrderDetail(context, orderId);
    },
    enabled: Boolean(context && orderId && canViewOrders),
  });

  const order = detailQuery.data;
  const deliveryInfo = useMemo(
    () => parseDeliveryInfo(order?.deliveryInfo ?? null),
    [order?.deliveryInfo],
  );

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!context || !orderId) {
        throw new Error("Missing order context");
      }

      return updateOrderStatus(context, orderId, {
        status,
        paymentStatus,
        shippingStatus,
        notes: notes.trim() || null,
      });
    },
    onSuccess: async (updated) => {
      toast.success(`Updated ${updated.orderNumber}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orders", context?.organizationId] }),
        queryClient.invalidateQueries({ queryKey: ["order-detail", context?.organizationId, orderId] }),
      ]);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  useEffect(() => {
    if (!order) {
      return;
    }
    setStatus(order.status);
    setPaymentStatus(order.paymentStatus);
    setShippingStatus(order.shippingStatus);
    setNotes(order.notes ?? "");
  }, [order]);

  if (isPending || accessPending || detailQuery.isLoading) {
    return <OrderDetailSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Missing workspace context"
        message="Select an organization before opening order detail."
        className="mt-4"
      />
    );
  }

  if (!canViewOrders) {
    return (
      <StatePanel
        tone="danger"
        title="Khong co quyen xem don hang"
        message="Role hien tai chua duoc cap quyen truy cap order detail."
        className="mt-4"
      />
    );
  }

  if (detailQuery.isError || !order) {
    return (
      <StatePanel
        tone="danger"
        title="Order detail unavailable"
        message={
          detailQuery.isError
            ? getApiErrorMessage(detailQuery.error)
            : "Order was not found."
        }
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Order detail"
        title={order.orderNumber}
        description={`Created on ${formatDateTime(order.createdAt)}. Review the full order, update statuses, and print a customer-facing invoice from one place.`}
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/orders">
                <ArrowLeft className="mr-2 size-4" />
                Back
              </Link>
            </Button>
            <Button variant="outline" onClick={() => detailQuery.refetch()} disabled={detailQuery.isFetching}>
              <RefreshCw className="mr-2 size-4" />
              Refresh
            </Button>
            <Button variant="outline" onClick={() => navigate(`/orders/${order.id}/print`)}>
              <Printer className="mr-2 size-4" />
              Print invoice
            </Button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1.6fr_0.95fr]">
        <div className="space-y-4">
          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Order summary</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <InfoBlock label="Customer" value={getCustomerLabel(order)} />
              <InfoBlock label="Payment method" value={order.paymentMethod || "Not specified"} />
              <InfoBlock label="Subtotal" value={formatCurrency(order.subtotal)} />
              <InfoBlock label="Total" value={formatCurrency(order.total)} />
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Order items</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-2xl border border-border/70">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead className="text-right">Unit price</TableHead>
                      <TableHead className="text-right">Subtotal</TableHead>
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
                <SummaryText label="Discount" value={formatCurrency(order.discountAmount)} />
                <SummaryText label="Shipping fee" value={formatCurrency(order.shippingFee)} />
                <SummaryText label="Created by" value={order.createdBy || "System"} />
                <SummaryText label="Updated at" value={formatDateTime(order.updatedAt)} />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Customer and delivery</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              <InfoBlock label="Customer name" value={order.customer?.name || getCustomerLabel(order)} />
              <InfoBlock label="Customer phone" value={order.customer?.phone || deliveryInfo?.recipientPhone || "-"} />
              <InfoBlock label="Customer email" value={order.customer?.email || "-"} />
              <InfoBlock label="Customer address" value={order.customer?.address || deliveryInfo?.recipientAddress || "-"} />
              <InfoBlock label="Recipient" value={deliveryInfo?.recipientName || "-"} />
              <InfoBlock
                label="Expected delivery"
                value={deliveryInfo?.expectedDeliveryAt ? formatDateTime(deliveryInfo.expectedDeliveryAt) : "-"}
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Status controls</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <StatusPill value={order.status} />
                <StatusPill value={order.paymentStatus} />
                <StatusPill value={order.shippingStatus} />
              </div>

              <div className="space-y-2">
                <Label>Order status</Label>
                <Select value={status} onValueChange={(value) => setStatus(value as OrderStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {orderStatuses.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Payment status</Label>
                <Select value={paymentStatus} onValueChange={(value) => setPaymentStatus(value as PaymentStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {paymentStatuses.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Shipping status</Label>
                <Select value={shippingStatus} onValueChange={(value) => setShippingStatus(value as ShippingStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {shippingStatuses.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="order-notes">Internal notes</Label>
                <Textarea
                  id="order-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Add a short explanation for the status change"
                />
              </div>

              <Button
                className="w-full"
                onClick={() => updateMutation.mutate()}
                disabled={updateMutation.isPending || !canUpdateOrders}
              >
                {updateMutation.isPending ? "Saving changes..." : "Save status update"}
              </Button>
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Assignment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-3 rounded-2xl border border-border/70 p-4">
                <div className="rounded-full bg-muted p-2">
                  <UserRound className="size-4" />
                </div>
                <div className="space-y-1">
                  <p className="font-medium">{order.assignedMember?.name || "Unassigned"}</p>
                  <p className="text-sm text-muted-foreground">
                    {order.assignedMember?.email || "No assignee email"}
                  </p>
                  <StatusPill value={order.assignedMember?.role || "pending"} label={order.assignedMember?.role || "No role"} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Timeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-2xl border border-border/70 p-4">
                <p className="font-medium">Order created</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatDateTime(order.createdAt)} by {order.createdBy || "System"}
                </p>
              </div>
              {order.timeline.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border/70 p-4 text-sm text-muted-foreground">
                  No tracked status changes yet.
                </div>
              ) : (
                order.timeline.map((entry) => {
                  const content = describeTimelineEntry(entry);
                  return (
                    <div key={entry.id} className="rounded-2xl border border-border/70 p-4">
                      <p className="font-medium">{content.title}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{content.description}</p>
                      <p className="mt-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                        {entry.actorName || entry.actorUserId || "System"} - {formatDateTime(entry.createdAt)}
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

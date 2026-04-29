import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3 } from "lucide-react";
import { toast } from "sonner";
import { useApiContext } from "@/hooks/use-api-context";
import {
  getApiErrorMessage,
  listOrders,
  type OrderRecord,
  updateOrderStatus,
} from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
}

function statusBadgeClass(status: string) {
  if (status === "paid" || status === "completed" || status === "confirmed") {
    return "border-emerald-500/40 text-emerald-600 bg-emerald-500/5";
  }
  if (status === "cancelled" || status === "failed" || status === "returned") {
    return "border-red-500/40 text-red-600 bg-red-500/5";
  }
  if (status === "shipping") {
    return "border-blue-500/40 text-blue-600 bg-blue-500/5";
  }
  return "border-amber-500/40 text-amber-600 bg-amber-500/5";
}

export default function OrdersPage() {
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();

  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null);
  const [status, setStatus] = useState<OrderRecord["status"]>("pending");
  const [paymentStatus, setPaymentStatus] =
    useState<OrderRecord["paymentStatus"]>("pending");
  const [shippingStatus, setShippingStatus] =
    useState<OrderRecord["shippingStatus"]>("pending");
  const [notes, setNotes] = useState("");

  const ordersQuery = useQuery({
    queryKey: ["orders", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listOrders(context);
    },
    enabled: Boolean(context),
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: {
      orderId: string;
      status: OrderRecord["status"];
      paymentStatus: OrderRecord["paymentStatus"];
      shippingStatus: OrderRecord["shippingStatus"];
      notes: string;
    }) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return updateOrderStatus(context, payload.orderId, {
        status: payload.status,
        paymentStatus: payload.paymentStatus,
        shippingStatus: payload.shippingStatus,
        notes: payload.notes.trim() || null,
      });
    },
    onSuccess: async () => {
      toast.success("Cập nhật trạng thái đơn hàng thành công");
      setEditingOrder(null);
      await queryClient.invalidateQueries({
        queryKey: ["orders", context?.organizationId],
      });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const orders = useMemo(() => ordersQuery.data?.data ?? [], [ordersQuery.data]);

  const openEditDialog = (order: OrderRecord) => {
    setEditingOrder(order);
    setStatus(order.status);
    setPaymentStatus(order.paymentStatus);
    setShippingStatus(order.shippingStatus);
    setNotes(order.notes ?? "");
  };

  const handleUpdate = () => {
    if (!editingOrder) {
      return;
    }

    updateMutation.mutate({
      orderId: editingOrder.id,
      status,
      paymentStatus,
      shippingStatus,
      notes,
    });
  };

  if (isPending) {
    return <p className="text-sm text-muted-foreground">Đang tải workspace context...</p>;
  }

  if (!context) {
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        <p className="text-sm text-destructive">
          Không tìm thấy thông tin tổ chức. Hãy chọn tổ chức trước.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 py-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Đơn hàng nội bộ</CardTitle>
        </CardHeader>
        <CardContent>
          {ordersQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Đang tải đơn hàng...</p>
          ) : ordersQuery.isError ? (
            <p className="text-sm text-destructive">{getApiErrorMessage(ordersQuery.error)}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mã đơn</TableHead>
                  <TableHead>Số SP</TableHead>
                  <TableHead className="text-right">Tổng tiền</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Shipping</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-20 text-center text-muted-foreground">
                      Chưa có đơn hàng nào.
                    </TableCell>
                  </TableRow>
                ) : (
                  orders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-medium">{order.orderNumber}</TableCell>
                      <TableCell>{order.items.length}</TableCell>
                      <TableCell className="text-right">{formatCurrency(order.total)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusBadgeClass(order.status)}>
                          {order.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={statusBadgeClass(order.paymentStatus)}
                        >
                          {order.paymentStatus}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={statusBadgeClass(order.shippingStatus)}
                        >
                          {order.shippingStatus}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(order)}
                          title="Cập nhật trạng thái"
                        >
                          <Edit3 className="size-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(editingOrder)} onOpenChange={(open) => !open && setEditingOrder(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cập nhật trạng thái đơn hàng</DialogTitle>
            <DialogDescription>
              {editingOrder?.orderNumber ?? "Order"} - cập nhật trạng thái đơn, thanh toán và giao hàng.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Order Status</Label>
              <Select
                value={status}
                onValueChange={(value) => setStatus(value as OrderRecord["status"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">draft</SelectItem>
                  <SelectItem value="pending">pending</SelectItem>
                  <SelectItem value="confirmed">confirmed</SelectItem>
                  <SelectItem value="completed">completed</SelectItem>
                  <SelectItem value="cancelled">cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Payment Status</Label>
              <Select
                value={paymentStatus}
                onValueChange={(value) =>
                  setPaymentStatus(value as OrderRecord["paymentStatus"])
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">pending</SelectItem>
                  <SelectItem value="paid">paid</SelectItem>
                  <SelectItem value="failed">failed</SelectItem>
                  <SelectItem value="refunded">refunded</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Shipping Status</Label>
              <Select
                value={shippingStatus}
                onValueChange={(value) =>
                  setShippingStatus(value as OrderRecord["shippingStatus"])
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">pending</SelectItem>
                  <SelectItem value="shipping">shipping</SelectItem>
                  <SelectItem value="completed">completed</SelectItem>
                  <SelectItem value="cancelled">cancelled</SelectItem>
                  <SelectItem value="returned">returned</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="order-notes">Notes</Label>
              <Input
                id="order-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingOrder(null)}>
              Hủy
            </Button>
            <Button onClick={handleUpdate} disabled={updateMutation.isPending}>
              {updateMutation.isPending ? "Đang lưu..." : "Lưu thay đổi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}


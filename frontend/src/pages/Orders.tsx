import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Edit3, MoreHorizontal, Plus, Search } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useApiContext } from "@/hooks/use-api-context";
import {
  getApiErrorMessage,
  listOrders,
  listWorkspaceMembers,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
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

function formatCurrency(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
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

const statusOptions = ["all", "draft", "pending", "confirmed", "completed", "cancelled"] as const;
const paymentOptions = ["all", "pending", "paid", "failed", "refunded"] as const;
const shippingOptions = ["all", "pending", "shipping", "completed", "cancelled", "returned"] as const;

function parseDeliveryInfo(order: OrderRecord) {
  if (!order.deliveryInfo) {
    return null;
  }

  try {
    return JSON.parse(order.deliveryInfo) as {
      recipientName?: string | null;
      recipientPhone?: string | null;
      recipientAddress?: string | null;
      expectedDeliveryAt?: string | null;
      customerName?: string | null;
      customerPhone?: string | null;
      customerAddress?: string | null;
    };
  } catch {
    return null;
  }
}

function getOrderCustomerLabel(order: OrderRecord) {
  if (order.customer?.name) {
    return order.customer.name;
  }

  const deliveryInfo = parseDeliveryInfo(order);
  return deliveryInfo?.customerName || deliveryInfo?.recipientName || "Khach le";
}

function getExpectedDeliveryLabel(order: OrderRecord) {
  const expectedDeliveryAt = parseDeliveryInfo(order)?.expectedDeliveryAt;
  if (!expectedDeliveryAt) {
    return "-";
  }

  return formatDate(expectedDeliveryAt);
}

export default function OrdersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<(typeof statusOptions)[number]>("all");
  const [paymentFilter, setPaymentFilter] = useState<(typeof paymentOptions)[number]>("all");
  const [shippingFilter, setShippingFilter] = useState<(typeof shippingOptions)[number]>("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const deferredSearch = useDeferredValue(search);

  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null);
  const [status, setStatus] = useState<OrderRecord["status"]>("pending");
  const [paymentStatus, setPaymentStatus] = useState<OrderRecord["paymentStatus"]>("pending");
  const [shippingStatus, setShippingStatus] = useState<OrderRecord["shippingStatus"]>("pending");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    setPage(1);
  }, [deferredSearch, statusFilter, paymentFilter, shippingFilter, assigneeFilter]);

  const membersQuery = useQuery({
    queryKey: ["workspace-members", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listWorkspaceMembers(context);
    },
    enabled: Boolean(context),
  });

  const ordersQuery = useQuery({
    queryKey: [
      "orders",
      context?.organizationId,
      page,
      limit,
      deferredSearch,
        statusFilter,
        paymentFilter,
        shippingFilter,
        assigneeFilter,
      ],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listOrders(context, {
        page,
        limit,
        search: deferredSearch || undefined,
        status: statusFilter,
        paymentStatus: paymentFilter,
        shippingStatus: shippingFilter,
        assignee: assigneeFilter === "unassigned" ? "unassigned" : "all",
        assignedMemberId:
          assigneeFilter !== "all" && assigneeFilter !== "unassigned"
            ? assigneeFilter
            : undefined,
      });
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
      toast.success("Cap nhat trang thai don hang thanh cong");
      setEditingOrder(null);
      await queryClient.invalidateQueries({ queryKey: ["orders", context?.organizationId] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (order: OrderRecord) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return updateOrderStatus(context, order.id, {
        status: "cancelled",
      });
    },
    onSuccess: async () => {
      toast.success("Da huy don hang");
      await queryClient.invalidateQueries({ queryKey: ["orders", context?.organizationId] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const orders = useMemo(() => ordersQuery.data?.data ?? [], [ordersQuery.data]);
  const pagination = ordersQuery.data?.pagination;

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

  const canCancelOrder = (order: OrderRecord) =>
    order.status !== "cancelled" && order.status !== "completed";

  if (isPending) {
    return <p className="text-sm text-muted-foreground">Dang tai workspace context...</p>;
  }

  if (!context) {
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        <p className="text-sm text-destructive">
          Khong tim thay thong tin to chuc. Hay chon to chuc truoc.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 py-4">
      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Don hang</CardTitle>
              <p className="text-sm text-muted-foreground">Quan ly don hang noi bo</p>
            </div>
            <Button onClick={() => navigate("/orders/new")}>
              <Plus className="mr-1 size-4" />
              Tao don hang
            </Button>
          </div>

          <div className="grid gap-2 md:grid-cols-5">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Tim theo ma don, ten KH, ghi chu..."
                className="pl-9"
              />
            </div>

            <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as (typeof statusOptions)[number])}>
              <SelectTrigger>
                <SelectValue placeholder="Trang thai don" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tat ca trang thai</SelectItem>
                <SelectItem value="draft">draft</SelectItem>
                <SelectItem value="pending">pending</SelectItem>
                <SelectItem value="confirmed">confirmed</SelectItem>
                <SelectItem value="completed">completed</SelectItem>
                <SelectItem value="cancelled">cancelled</SelectItem>
              </SelectContent>
            </Select>

            <Select value={paymentFilter} onValueChange={(value) => setPaymentFilter(value as (typeof paymentOptions)[number])}>
              <SelectTrigger>
                <SelectValue placeholder="Thanh toan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tat ca thanh toan</SelectItem>
                <SelectItem value="pending">pending</SelectItem>
                <SelectItem value="paid">paid</SelectItem>
                <SelectItem value="failed">failed</SelectItem>
                <SelectItem value="refunded">refunded</SelectItem>
              </SelectContent>
            </Select>

            <Select value={shippingFilter} onValueChange={(value) => setShippingFilter(value as (typeof shippingOptions)[number])}>
              <SelectTrigger>
                <SelectValue placeholder="Van chuyen" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tat ca giao hang</SelectItem>
                <SelectItem value="pending">pending</SelectItem>
                <SelectItem value="shipping">shipping</SelectItem>
                <SelectItem value="completed">completed</SelectItem>
                <SelectItem value="cancelled">cancelled</SelectItem>
                <SelectItem value="returned">returned</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2 md:grid-cols-5">
            <div className="md:col-span-2" />
            <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Nguoi phu trach" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tat ca nguoi phu trach</SelectItem>
                <SelectItem value="unassigned">Chua giao</SelectItem>
                {(membersQuery.data ?? []).map((member) => (
                  <SelectItem key={member.memberId} value={member.memberId}>
                    {member.name} ({member.role})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {ordersQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Dang tai don hang...</p>
          ) : ordersQuery.isError ? (
            <p className="text-sm text-destructive">{getApiErrorMessage(ordersQuery.error)}</p>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ma don</TableHead>
                    <TableHead>Khach hang</TableHead>
                    <TableHead className="text-right">Tong tien</TableHead>
                    <TableHead>Ngay tao</TableHead>
                    <TableHead>Nhan du kien</TableHead>
                    <TableHead>Thanh toan</TableHead>
                    <TableHead>Van chuyen</TableHead>
                    <TableHead>Phu trach</TableHead>
                    <TableHead>Trang thai don</TableHead>
                    <TableHead className="text-right">Thao tac</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="h-20 text-center text-muted-foreground">
                        Khong co don hang nao.
                      </TableCell>
                    </TableRow>
                  ) : (
                    orders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="font-medium">{order.orderNumber}</TableCell>
                        <TableCell>
                          {order.customer ? (
                            <Link
                              to={`/customers/${order.customer.id}`}
                              className="text-primary underline-offset-2 hover:underline"
                            >
                              {order.customer.name}
                            </Link>
                          ) : (
                            <span className="text-muted-foreground">{getOrderCustomerLabel(order)}</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">{formatCurrency(order.total)}</TableCell>
                        <TableCell>{formatDate(order.createdAt)}</TableCell>
                        <TableCell>{getExpectedDeliveryLabel(order)}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={statusBadgeClass(order.paymentStatus)}>
                            {order.paymentStatus}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={statusBadgeClass(order.shippingStatus)}>
                            {order.shippingStatus}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {order.assignedTo
                            ? (membersQuery.data?.find((member) => member.memberId === order.assignedTo)?.name ??
                              "Da giao")
                            : "Chua giao"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={statusBadgeClass(order.status)}>
                            {order.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openEditDialog(order)}
                            >
                              <Edit3 className="mr-1 size-4" />
                              Chi tiet
                            </Button>

                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button type="button" variant="ghost" size="icon">
                                  <MoreHorizontal className="size-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={async () => {
                                    await navigator.clipboard.writeText(order.orderNumber);
                                    toast.success("Da sao chep ma don");
                                  }}
                                >
                                  <Copy className="size-4" />
                                  Sao chep ma don
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={!canCancelOrder(order) || cancelMutation.isPending}
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => cancelMutation.mutate(order)}
                                >
                                  Huy don hang
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  Tong {pagination?.total ?? 0} don
                </p>

                <div className="flex items-center gap-2">
                  <Label htmlFor="order-limit" className="text-xs text-muted-foreground">
                    So dong
                  </Label>
                  <Select
                    value={String(limit)}
                    onValueChange={(value) => {
                      setLimit(Number.parseInt(value, 10));
                      setPage(1);
                    }}
                  >
                    <SelectTrigger id="order-limit" className="w-[80px]">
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
                    onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                  >
                    Truoc
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Trang {pagination?.page ?? page} / {pagination?.totalPages ?? 1}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page >= (pagination?.totalPages ?? 1)}
                    onClick={() => setPage((prev) => prev + 1)}
                  >
                    Sau
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(editingOrder)} onOpenChange={(open) => !open && setEditingOrder(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cap nhat trang thai don hang</DialogTitle>
            <DialogDescription>
              {editingOrder?.orderNumber ?? "Order"} - cap nhat trang thai don, thanh toan va giao hang.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Order status</Label>
              <Select value={status} onValueChange={(value) => setStatus(value as OrderRecord["status"])}>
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
              <Label>Payment status</Label>
              <Select value={paymentStatus} onValueChange={(value) => setPaymentStatus(value as OrderRecord["paymentStatus"])}>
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
              <Label>Shipping status</Label>
              <Select value={shippingStatus} onValueChange={(value) => setShippingStatus(value as OrderRecord["shippingStatus"])}>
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
              <Input id="order-notes" value={notes} onChange={(event) => setNotes(event.target.value)} />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingOrder(null)}>
              Huy
            </Button>
            <Button onClick={handleUpdate} disabled={updateMutation.isPending}>
              {updateMutation.isPending ? "Dang luu..." : "Luu thay doi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

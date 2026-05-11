import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, MoreHorizontal, Plus, Search, SlidersHorizontal } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  getApiErrorMessage,
  listOrders,
  listWorkspaceMembers,
  type OrderRecord,
  updateOrderStatus,
} from "@/lib/api-client";
import { formatCurrency, formatDateTime, parseDeliveryInfo } from "@/lib/order-ui";

const statusOptions = ["all", "draft", "pending", "confirmed", "completed", "cancelled"] as const;
const paymentOptions = ["all", "pending", "paid", "failed", "refunded"] as const;
const shippingOptions = ["all", "pending", "shipping", "completed", "cancelled", "returned"] as const;

function getOrderCustomerLabel(order: OrderRecord) {
  if (order.customer?.name) {
    return order.customer.name;
  }

  const deliveryInfo = parseDeliveryInfo(order.deliveryInfo);
  return deliveryInfo?.customerName || deliveryInfo?.recipientName || "Khach le";
}

function getExpectedDeliveryLabel(order: OrderRecord) {
  const expectedDeliveryAt = parseDeliveryInfo(order.deliveryInfo)?.expectedDeliveryAt;
  if (!expectedDeliveryAt) {
    return "-";
  }

  return formatDateTime(expectedDeliveryAt);
}

function OrdersSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-36 rounded-3xl" />
      <Skeleton className="h-36 rounded-2xl" />
      <Skeleton className="h-[440px] rounded-2xl" />
    </div>
  );
}

export default function OrdersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canViewOrders = can("order", "view");
  const canCreateOrders = can("order", "create");
  const canUpdateOrders = can("order", "update");
  const canViewMembers = can("member", "view");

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
    enabled: Boolean(context && canViewMembers),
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
    enabled: Boolean(context && canViewOrders),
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
      toast.success("Order status updated");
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
      toast.success("Order cancelled");
      await queryClient.invalidateQueries({ queryKey: ["orders", context?.organizationId] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const orders = useMemo(() => ordersQuery.data?.data ?? [], [ordersQuery.data]);
  const pagination = ordersQuery.data?.pagination;
  const activeFilterCount = [
    deferredSearch,
    statusFilter !== "all",
    paymentFilter !== "all",
    shippingFilter !== "all",
    assigneeFilter !== "all",
  ].filter(Boolean).length;
  const assignedNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const member of membersQuery.data ?? []) {
      map.set(member.memberId, member.name);
    }
    return map;
  }, [membersQuery.data]);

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

  if (isPending || accessPending) {
    return <OrdersSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Missing workspace context"
        message="Select an organization before managing orders."
        className="mt-4"
      />
    );
  }

  if (!canViewOrders) {
    return (
      <StatePanel
        tone="danger"
        title="Khong co quyen xem don hang"
        message="Role hien tai chua duoc cap quyen xem module orders."
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Business"
        title="Order operations"
        description="Review internal orders, track payment and shipping, and move quickly from list view into detail or invoice workflows."
        actions={
          <Button onClick={() => navigate("/orders/new")} disabled={!canCreateOrders}>
            <Plus className="mr-2 size-4" />
            Create order
          </Button>
        }
      />

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Filters</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Narrow the workload by status, payment, shipping, or assignee.
              </p>
            </div>
            <div className="rounded-full border border-border/70 bg-muted/15 px-3 py-1.5 text-sm text-muted-foreground">
              {activeFilterCount} active filter{activeFilterCount === 1 ? "" : "s"}
            </div>
          </div>

          <div className="grid gap-3 xl:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,0.75fr))]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by order number, customer, or notes"
                className="pl-9"
              />
            </div>

            <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as (typeof statusOptions)[number])}>
              <SelectTrigger>
                <SelectValue placeholder="Order status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All order statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="confirmed">Confirmed</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>

            <Select value={paymentFilter} onValueChange={(value) => setPaymentFilter(value as (typeof paymentOptions)[number])}>
              <SelectTrigger>
                <SelectValue placeholder="Payment" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All payments</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
                <SelectItem value="refunded">Refunded</SelectItem>
              </SelectContent>
            </Select>

            <Select value={shippingFilter} onValueChange={(value) => setShippingFilter(value as (typeof shippingOptions)[number])}>
              <SelectTrigger>
                <SelectValue placeholder="Shipping" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All shipping</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="shipping">Shipping</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
                <SelectItem value="returned">Returned</SelectItem>
              </SelectContent>
            </Select>

            <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Assignee" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All assignees</SelectItem>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {(membersQuery.data ?? []).map((member) => (
                  <SelectItem key={member.memberId} value={member.memberId}>
                    {member.name} ({member.role})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {activeFilterCount > 0 ? (
            <div className="flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  setPaymentFilter("all");
                  setShippingFilter("all");
                  setAssigneeFilter("all");
                }}
              >
                <SlidersHorizontal className="mr-2 size-4" />
                Reset all filters
              </Button>
            </div>
          ) : null}
        </CardHeader>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Order list</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {ordersQuery.isLoading ? (
            <OrdersTableSkeleton />
          ) : ordersQuery.isError ? (
            <StatePanel tone="danger" message={getApiErrorMessage(ordersQuery.error)} />
          ) : orders.length === 0 ? (
            <EmptyState
              icon={Search}
              title={activeFilterCount > 0 ? "No matching orders" : "No orders yet"}
              description={
                activeFilterCount > 0
                  ? "Try widening the filters or clearing the search term to bring matching orders back."
                  : "Create the first order to activate order tracking, customer detail links, and invoice actions."
              }
              action={
                activeFilterCount > 0 ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("all");
                      setPaymentFilter("all");
                      setShippingFilter("all");
                      setAssigneeFilter("all");
                    }}
                  >
                    Clear filters
                  </Button>
                ) : (
                  <Button onClick={() => navigate("/orders/new")} disabled={!canCreateOrders}>
                    <Plus className="mr-2 size-4" />
                    Create order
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
                      <TableHead>Order</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead>Expected delivery</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead>Shipping</TableHead>
                      <TableHead>Assignee</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell>
                          <div className="space-y-1">
                            <p className="font-medium">{order.orderNumber}</p>
                            <p className="text-sm text-muted-foreground">
                              {order.paymentMethod || "No payment method"}
                            </p>
                          </div>
                        </TableCell>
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
                        <TableCell>{formatDateTime(order.createdAt)}</TableCell>
                        <TableCell>{getExpectedDeliveryLabel(order)}</TableCell>
                        <TableCell>
                          <StatusPill value={order.paymentStatus} />
                        </TableCell>
                        <TableCell>
                          <StatusPill value={order.shippingStatus} />
                        </TableCell>
                        <TableCell>
                          {order.assignedTo
                            ? assignedNameById.get(order.assignedTo) ?? "Assigned"
                            : "Unassigned"}
                        </TableCell>
                        <TableCell>
                          <StatusPill value={order.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button type="button" variant="outline" size="sm" asChild>
                              <Link to={`/orders/${order.id}`}>Detail</Link>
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
                                    toast.success("Order number copied");
                                  }}
                                >
                                  <Copy className="size-4" />
                                  Copy order number
                                </DropdownMenuItem>
                                {canUpdateOrders ? (
                                  <DropdownMenuItem onClick={() => openEditDialog(order)}>
                                    Update status
                                  </DropdownMenuItem>
                                ) : null}
                                {canUpdateOrders ? (
                                  <DropdownMenuItem
                                    disabled={!canCancelOrder(order) || cancelMutation.isPending}
                                    className="text-destructive focus:text-destructive"
                                    onClick={() => cancelMutation.mutate(order)}
                                  >
                                    Cancel order
                                  </DropdownMenuItem>
                                ) : null}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  Showing {orders.length} of {pagination?.total ?? orders.length} orders
                </p>

                <div className="flex items-center gap-2">
                  <Label htmlFor="order-limit" className="text-xs text-muted-foreground">
                    Rows
                  </Label>
                  <Select
                    value={String(limit)}
                    onValueChange={(value) => {
                      setLimit(Number.parseInt(value, 10));
                      setPage(1);
                    }}
                  >
                    <SelectTrigger id="order-limit" className="w-[84px]">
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
                    Previous
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {pagination?.page ?? page} / {pagination?.totalPages ?? 1}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page >= (pagination?.totalPages ?? 1)}
                    onClick={() => setPage((prev) => prev + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(editingOrder)} onOpenChange={(open) => !open && setEditingOrder(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Update order status</DialogTitle>
            <DialogDescription>
              {editingOrder?.orderNumber ?? "Order"} - keep order, payment, and shipping states aligned before the next handoff.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label>Order status</Label>
                <Select value={status} onValueChange={(value) => setStatus(value as OrderRecord["status"])}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="confirmed">Confirmed</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Payment</Label>
                <Select value={paymentStatus} onValueChange={(value) => setPaymentStatus(value as OrderRecord["paymentStatus"])}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="failed">Failed</SelectItem>
                    <SelectItem value="refunded">Refunded</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Shipping</Label>
                <Select value={shippingStatus} onValueChange={(value) => setShippingStatus(value as OrderRecord["shippingStatus"])}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="shipping">Shipping</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                    <SelectItem value="returned">Returned</SelectItem>
                  </SelectContent>
                </Select>
              </div>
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
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingOrder(null)}>
              Cancel
            </Button>
            <Button onClick={handleUpdate} disabled={updateMutation.isPending || !canUpdateOrders}>
              {updateMutation.isPending ? "Saving..." : "Save update"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OrdersTableSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 7 }).map((_, index) => (
        <div
          key={`orders-row-skeleton-${index}`}
          className="grid grid-cols-[1.3fr_1.2fr_0.8fr_1fr_1fr_0.9fr_0.9fr_1fr_0.9fr_80px] items-center gap-3 rounded-2xl border border-border/70 px-4 py-4"
        >
          {Array.from({ length: 10 }).map((__, cellIndex) => (
            <Skeleton
              key={`orders-row-skeleton-${index}-cell-${cellIndex}`}
              className={`h-4 ${cellIndex === 0 ? "w-28" : cellIndex === 9 ? "ml-auto w-10" : "w-full"}`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

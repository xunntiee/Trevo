import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Download, MoreHorizontal, Plus, Search, SlidersHorizontal } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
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
import { buildExportFilename, exportToCsv } from "@/lib/export-csv";

const statusOptions = ["all", "draft", "pending", "confirmed", "completed", "cancelled"] as const;
const paymentOptions = ["all", "pending", "paid", "failed", "refunded"] as const;
const shippingOptions = ["all", "pending", "shipping", "completed", "cancelled", "returned"] as const;

function getFilterParam<T extends readonly string[]>(options: T, value: string | null, fallback: T[number]) {
  if (!value) {
    return fallback;
  }

  return options.includes(value as T[number]) ? (value as T[number]) : fallback;
}

function getPositiveIntParam(value: string | null, fallback: number) {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function getOrderCustomerLabel(order: OrderRecord) {
  if (order.customer?.name) {
    return order.customer.name;
  }

  const deliveryInfo = parseDeliveryInfo(order.deliveryInfo);
  return deliveryInfo?.customerName || deliveryInfo?.recipientName || "Khách lẻ";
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
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canViewOrders = can("order", "view");
  const canCreateOrders = can("order", "create");
  const canUpdateOrders = can("order", "update");
  const canViewMembers = can("member", "view");

  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const [statusFilter, setStatusFilter] = useState<(typeof statusOptions)[number]>(() =>
    getFilterParam(statusOptions, searchParams.get("status"), "all"),
  );
  const [paymentFilter, setPaymentFilter] = useState<(typeof paymentOptions)[number]>(() =>
    getFilterParam(paymentOptions, searchParams.get("paymentStatus"), "all"),
  );
  const [shippingFilter, setShippingFilter] = useState<(typeof shippingOptions)[number]>(() =>
    getFilterParam(shippingOptions, searchParams.get("shippingStatus"), "all"),
  );
  const [assigneeFilter, setAssigneeFilter] = useState(() => searchParams.get("assignee") ?? "all");
  const [page, setPage] = useState(() => getPositiveIntParam(searchParams.get("page"), 1));
  const [limit, setLimit] = useState(() => getPositiveIntParam(searchParams.get("limit"), 10));

  const deferredSearch = useDeferredValue(search);

  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null);
  const [status, setStatus] = useState<OrderRecord["status"]>("pending");
  const [paymentStatus, setPaymentStatus] = useState<OrderRecord["paymentStatus"]>("pending");
  const [shippingStatus, setShippingStatus] = useState<OrderRecord["shippingStatus"]>("pending");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    setPage(1);
  }, [deferredSearch, statusFilter, paymentFilter, shippingFilter, assigneeFilter]);

  useEffect(() => {
    const nextSearch = searchParams.get("q") ?? "";
    const nextStatus = getFilterParam(statusOptions, searchParams.get("status"), "all");
    const nextPayment = getFilterParam(paymentOptions, searchParams.get("paymentStatus"), "all");
    const nextShipping = getFilterParam(shippingOptions, searchParams.get("shippingStatus"), "all");
    const nextAssignee = searchParams.get("assignee") ?? "all";
    const nextPage = getPositiveIntParam(searchParams.get("page"), 1);
    const nextLimit = getPositiveIntParam(searchParams.get("limit"), 10);

    if (search !== nextSearch) {
      setSearch(nextSearch);
    }
    if (statusFilter !== nextStatus) {
      setStatusFilter(nextStatus);
    }
    if (paymentFilter !== nextPayment) {
      setPaymentFilter(nextPayment);
    }
    if (shippingFilter !== nextShipping) {
      setShippingFilter(nextShipping);
    }
    if (assigneeFilter !== nextAssignee) {
      setAssigneeFilter(nextAssignee);
    }
    if (page !== nextPage) {
      setPage(nextPage);
    }
    if (limit !== nextLimit) {
      setLimit(nextLimit);
    }
  }, [assigneeFilter, limit, page, paymentFilter, search, searchParams, shippingFilter, statusFilter]);

  useEffect(() => {
    const nextParams = new URLSearchParams();

    if (search.trim()) {
      nextParams.set("q", search.trim());
    }
    if (statusFilter !== "all") {
      nextParams.set("status", statusFilter);
    }
    if (paymentFilter !== "all") {
      nextParams.set("paymentStatus", paymentFilter);
    }
    if (shippingFilter !== "all") {
      nextParams.set("shippingStatus", shippingFilter);
    }
    if (assigneeFilter !== "all") {
      nextParams.set("assignee", assigneeFilter);
    }
    if (page !== 1) {
      nextParams.set("page", String(page));
    }
    if (limit !== 10) {
      nextParams.set("limit", String(limit));
    }

    if (nextParams.toString() !== searchParams.toString()) {
      setSearchParams(nextParams, { replace: true });
    }
  }, [
    assigneeFilter,
    limit,
    page,
    paymentFilter,
    search,
    searchParams,
    setSearchParams,
    shippingFilter,
    statusFilter,
  ]);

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
      toast.success("Đã cập nhật trạng thái đơn hàng");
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
      toast.success("Đã huỷ đơn hàng");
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
        title="Thiếu ngữ cảnh không gian làm việc"
        message="Vui lòng chọn tổ chức trước khi quản lý đơn hàng."
        className="mt-4"
      />
    );
  }

  if (!canViewOrders) {
    return (
      <StatePanel
        tone="danger"
        title="Không có quyền xem đơn hàng"
        message="Vai trò hiện tại chưa được cấp quyền xem đơn hàng."
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Kinh doanh"
        title="Quản lý đơn hàng"
        description="Xem đơn hàng nội bộ, theo dõi thanh toán và vận chuyển, chuyển nhanh từ danh sách sang chi tiết hoặc hoá đơn."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (orders.length === 0) {
                  toast.info("Chưa có đơn hàng nào để xuất");
                  return;
                }
                exportToCsv(buildExportFilename("orders"), orders, [
                  { header: "Mã đơn", value: (o) => o.orderNumber },
                  { header: "Khách hàng", value: (o) => getOrderCustomerLabel(o) },
                  { header: "Trạng thái", value: (o) => o.status },
                  { header: "Thanh toán", value: (o) => o.paymentStatus },
                  { header: "Vận chuyển", value: (o) => o.shippingStatus },
                  { header: "Phương thức", value: (o) => o.paymentMethod ?? "" },
                  { header: "Tạm tính", value: (o) => o.subtotal, format: "currency" },
                  { header: "Giảm giá", value: (o) => o.discountAmount, format: "currency" },
                  { header: "Phí vận chuyển", value: (o) => o.shippingFee, format: "currency" },
                  { header: "Tổng", value: (o) => o.total, format: "currency" },
                  { header: "Ngày tạo", value: (o) => o.createdAt, format: "datetime" },
                  { header: "Giao dự kiến", value: (o) => getExpectedDeliveryLabel(o) },
                  { header: "Ghi chú", value: (o) => o.notes ?? "" },
                ]);
                toast.success(`Đã xuất ${orders.length} đơn hàng`);
              }}
            >
              <Download className="mr-2 size-4" />
              Xuất Excel
            </Button>
            <Button onClick={() => navigate("/orders/new")} disabled={!canCreateOrders}>
              <Plus className="mr-2 size-4" />
              Tạo đơn hàng
            </Button>
          </div>
        }
      />

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Bộ lọc</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Lọc theo trạng thái, thanh toán, vận chuyển hoặc người phụ trách.
              </p>
            </div>
            <div className="rounded-full border border-border/70 bg-muted/15 px-3 py-1.5 text-sm text-muted-foreground">
              {activeFilterCount} bộ lọc đang áp dụng
            </div>
          </div>

          <div className="grid gap-3 xl:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,0.75fr))]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Tìm theo mã đơn, khách hàng hoặc ghi chú"
                aria-label="Tìm kiếm đơn hàng"
                className="pl-9"
              />
            </div>

            <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as (typeof statusOptions)[number])}>
              <SelectTrigger>
                <SelectValue placeholder="Trạng thái đơn" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả trạng thái</SelectItem>
                <SelectItem value="draft">Nháp</SelectItem>
                <SelectItem value="pending">Chờ xử lý</SelectItem>
                <SelectItem value="confirmed">Đã xác nhận</SelectItem>
                <SelectItem value="completed">Hoàn thành</SelectItem>
                <SelectItem value="cancelled">Đã huỷ</SelectItem>
              </SelectContent>
            </Select>

            <Select value={paymentFilter} onValueChange={(value) => setPaymentFilter(value as (typeof paymentOptions)[number])}>
              <SelectTrigger>
                <SelectValue placeholder="Thanh toán" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả thanh toán</SelectItem>
                <SelectItem value="pending">Chờ xử lý</SelectItem>
                <SelectItem value="paid">Đã thanh toán</SelectItem>
                <SelectItem value="failed">Thất bại</SelectItem>
                <SelectItem value="refunded">Đã hoàn tiền</SelectItem>
              </SelectContent>
            </Select>

            <Select value={shippingFilter} onValueChange={(value) => setShippingFilter(value as (typeof shippingOptions)[number])}>
              <SelectTrigger>
                <SelectValue placeholder="Vận chuyển" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả vận chuyển</SelectItem>
                <SelectItem value="pending">Chờ xử lý</SelectItem>
                <SelectItem value="shipping">Đang giao</SelectItem>
                <SelectItem value="completed">Hoàn thành</SelectItem>
                <SelectItem value="cancelled">Đã huỷ</SelectItem>
                <SelectItem value="returned">Đã trả hàng</SelectItem>
              </SelectContent>
            </Select>

            <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Phụ trách" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả phụ trách</SelectItem>
                <SelectItem value="unassigned">Chưa phân công</SelectItem>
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
                Đặt lại bộ lọc
              </Button>
            </div>
          ) : null}
        </CardHeader>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Danh sách đơn hàng</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {ordersQuery.isLoading ? (
            <OrdersTableSkeleton />
          ) : ordersQuery.isError ? (
            <StatePanel tone="danger" message={getApiErrorMessage(ordersQuery.error)} />
          ) : orders.length === 0 ? (
            <EmptyState
              icon={Search}
              title={activeFilterCount > 0 ? "Không tìm thấy đơn hàng" : "Chưa có đơn hàng"}
              description={
                activeFilterCount > 0
                  ? "Thử mở rộng bộ lọc hoặc xoá từ khoá tìm kiếm để hiển thị đơn hàng phù hợp."
                  : "Tạo đơn hàng đầu tiên để kích hoạt theo dõi đơn hàng, liên kết khách hàng và thao tác hoá đơn."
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
                    Xóa bộ lọc
                  </Button>
                ) : (
                  <Button onClick={() => navigate("/orders/new")} disabled={!canCreateOrders}>
                    <Plus className="mr-2 size-4" />
                    Tạo đơn hàng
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
                      <TableHead>Đơn hàng</TableHead>
                      <TableHead>Khách hàng</TableHead>
                      <TableHead className="text-right">Tổng tiền</TableHead>
                      <TableHead>Ngày tạo</TableHead>
                      <TableHead>Ngày giao dự kiến</TableHead>
                      <TableHead>Thanh toán</TableHead>
                      <TableHead>Vận chuyển</TableHead>
                      <TableHead>Phụ trách</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell>
                          <div className="space-y-1">
                            <p className="font-medium">{order.orderNumber}</p>
                            <p className="text-sm text-muted-foreground">
                              {order.paymentMethod || "Chưa có phương thức"}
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
                            ? assignedNameById.get(order.assignedTo) ?? "Đã phân công"
                            : "Chưa phân công"}
                        </TableCell>
                        <TableCell>
                          <StatusPill value={order.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button type="button" variant="outline" size="sm" asChild>
                              <Link to={`/orders/${order.id}`}>Chi tiết</Link>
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
                                    toast.success("Đã sao chép mã đơn");
                                  }}
                                >
                                  <Copy className="size-4" />
                                  Sao chép mã đơn
                                </DropdownMenuItem>
                                {canUpdateOrders ? (
                                  <DropdownMenuItem onClick={() => openEditDialog(order)}>
                                    Cập nhật trạng thái
                                  </DropdownMenuItem>
                                ) : null}
                                {canUpdateOrders ? (
                                  <DropdownMenuItem
                                    disabled={!canCancelOrder(order) || cancelMutation.isPending}
                                    className="text-destructive focus:text-destructive"
                                    onClick={() => cancelMutation.mutate(order)}
                                  >
                                    Huỷ đơn hàng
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
                  Hiển thị {orders.length} / {pagination?.total ?? orders.length} đơn hàng
                </p>

                <div className="flex items-center gap-2">
                  <Label htmlFor="order-limit" className="text-xs text-muted-foreground">
                    Hàng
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
                    Trước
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
                    Tiếp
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
            <DialogTitle>Cập nhật trạng thái đơn hàng</DialogTitle>
            <DialogDescription>
              {editingOrder?.orderNumber ?? "Đơn hàng"} - đồng bộ trạng thái đơn hàng, thanh toán và vận chuyển trước khi chuyển giao.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label>Trạng thái đơn hàng</Label>
                <Select value={status} onValueChange={(value) => setStatus(value as OrderRecord["status"])}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Nháp</SelectItem>
                    <SelectItem value="pending">Chờ xử lý</SelectItem>
                    <SelectItem value="confirmed">Đã xác nhận</SelectItem>
                    <SelectItem value="completed">Hoàn thành</SelectItem>
                    <SelectItem value="cancelled">Đã huỷ</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Thanh toán</Label>
                <Select value={paymentStatus} onValueChange={(value) => setPaymentStatus(value as OrderRecord["paymentStatus"])}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Chờ xử lý</SelectItem>
                    <SelectItem value="paid">Đã thanh toán</SelectItem>
                    <SelectItem value="failed">Thất bại</SelectItem>
                    <SelectItem value="refunded">Đã hoàn tiền</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Vận chuyển</Label>
                <Select value={shippingStatus} onValueChange={(value) => setShippingStatus(value as OrderRecord["shippingStatus"])}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Chờ xử lý</SelectItem>
                    <SelectItem value="shipping">Đang giao</SelectItem>
                    <SelectItem value="completed">Hoàn thành</SelectItem>
                    <SelectItem value="cancelled">Đã huỷ</SelectItem>
                    <SelectItem value="returned">Đã trả hàng</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="order-notes">Ghi chú nội bộ</Label>
              <Textarea
                id="order-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Ghi chú ngắn cho lần cập nhật trạng thái"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingOrder(null)}>
              Huỷ
            </Button>
            <Button onClick={handleUpdate} disabled={updateMutation.isPending || !canUpdateOrders}>
              {updateMutation.isPending ? "Đang lưu..." : "Lưu cập nhật"}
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

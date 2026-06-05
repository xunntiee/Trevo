import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Plus } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { showError, showSuccess, showInfo } from "@/lib/toast-helpers";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { Button } from "@/components/ui/button";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  getApiErrorMessage,
  listOrders,
  listWorkspaceMembers,
  type OrderRecord,
  updateOrderStatus,
} from "@/lib/api-client";
import { buildExportFilename, exportToCsv } from "@/lib/export-csv";
import { OrderStatusDialog } from "./components/order-status-dialog";
import { OrdersFiltersCard } from "./components/orders-filters-card";
import { OrdersListCard } from "./components/orders-list-card";
import { OrdersSkeleton } from "./components/orders-skeleton";
import {
  getExpectedDeliveryLabel,
  getFilterParam,
  getOrderCustomerLabel,
  getPositiveIntParam,
  paymentOptions,
  shippingOptions,
  statusOptions,
} from "./utils";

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
      showSuccess("Đã cập nhật trạng thái đơn hàng");
      setEditingOrder(null);
      await queryClient.invalidateQueries({ queryKey: ["orders", context?.organizationId] });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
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
      showSuccess("Đã huỷ đơn hàng");
      await queryClient.invalidateQueries({ queryKey: ["orders", context?.organizationId] });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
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

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setPaymentFilter("all");
    setShippingFilter("all");
    setAssigneeFilter("all");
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
                  showInfo("Chưa có đơn hàng nào để xuất");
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
                showSuccess(`Đã xuất ${orders.length} đơn hàng`);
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

      <OrdersFiltersCard
        search={search}
        statusFilter={statusFilter}
        paymentFilter={paymentFilter}
        shippingFilter={shippingFilter}
        assigneeFilter={assigneeFilter}
        activeFilterCount={activeFilterCount}
        members={membersQuery.data ?? []}
        onSearchChange={setSearch}
        onStatusFilterChange={setStatusFilter}
        onPaymentFilterChange={setPaymentFilter}
        onShippingFilterChange={setShippingFilter}
        onAssigneeFilterChange={setAssigneeFilter}
        onResetFilters={resetFilters}
      />

      <OrdersListCard
        orders={orders}
        pagination={pagination}
        activeFilterCount={activeFilterCount}
        canCreateOrders={canCreateOrders}
        canUpdateOrders={canUpdateOrders}
        isLoading={ordersQuery.isLoading}
        errorMessage={ordersQuery.isError ? getApiErrorMessage(ordersQuery.error) : undefined}
        page={page}
        limit={limit}
        assignedNameById={assignedNameById}
        cancelMutationPending={cancelMutation.isPending}
        onCreateOrder={() => navigate("/orders/new")}
        onResetFilters={resetFilters}
        onLimitChange={(value) => {
          setLimit(value);
          setPage(1);
        }}
        onPreviousPage={() => setPage((prev) => Math.max(prev - 1, 1))}
        onNextPage={() => setPage((prev) => prev + 1)}
        onCopyOrderNumber={async (orderNumber) => {
          await navigator.clipboard.writeText(orderNumber);
          showSuccess("Đã sao chép mã đơn");
        }}
        onOpenEditDialog={openEditDialog}
        onCancelOrder={(order) => cancelMutation.mutate(order)}
        canCancelOrder={canCancelOrder}
      />

      <OrderStatusDialog
        editingOrder={editingOrder}
        status={status}
        paymentStatus={paymentStatus}
        shippingStatus={shippingStatus}
        notes={notes}
        canUpdateOrders={canUpdateOrders}
        isPending={updateMutation.isPending}
        onClose={() => setEditingOrder(null)}
        onStatusChange={setStatus}
        onPaymentStatusChange={setPaymentStatus}
        onShippingStatusChange={setShippingStatus}
        onNotesChange={setNotes}
        onSave={handleUpdate}
      />
    </div>
  );
}

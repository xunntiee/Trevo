import { useDeferredValue, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Plus } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { showError, showInfo, showSuccess } from "@/lib/toast-helpers";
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

type ParamOptions = {
  resetPage?: boolean;
};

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

  const search = searchParams.get("q") ?? "";
  const statusFilter = getFilterParam(statusOptions, searchParams.get("status"), "all");
  const paymentFilter = getFilterParam(paymentOptions, searchParams.get("paymentStatus"), "all");
  const shippingFilter = getFilterParam(shippingOptions, searchParams.get("shippingStatus"), "all");
  const assigneeFilter = searchParams.get("assignee") ?? "all";
  const page = getPositiveIntParam(searchParams.get("page"), 1);
  const limit = getPositiveIntParam(searchParams.get("limit"), 10);
  const deferredSearch = useDeferredValue(search);

  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null);
  const [status, setStatus] = useState<OrderRecord["status"]>("pending");
  const [paymentStatus, setPaymentStatus] = useState<OrderRecord["paymentStatus"]>("pending");
  const [shippingStatus, setShippingStatus] = useState<OrderRecord["shippingStatus"]>("pending");
  const [notes, setNotes] = useState("");

  const updateOrderParams = (
    mutator: (params: URLSearchParams) => void,
    options?: ParamOptions,
  ) => {
    const nextParams = new URLSearchParams(searchParams);
    mutator(nextParams);

    if (options?.resetPage) {
      nextParams.delete("page");
    }

    const searchValue = nextParams.get("q")?.trim() ?? "";
    if (searchValue) {
      nextParams.set("q", searchValue);
    } else {
      nextParams.delete("q");
    }

    const normalizedStatus = getFilterParam(statusOptions, nextParams.get("status"), "all");
    if (normalizedStatus === "all") {
      nextParams.delete("status");
    } else {
      nextParams.set("status", normalizedStatus);
    }

    const normalizedPayment = getFilterParam(paymentOptions, nextParams.get("paymentStatus"), "all");
    if (normalizedPayment === "all") {
      nextParams.delete("paymentStatus");
    } else {
      nextParams.set("paymentStatus", normalizedPayment);
    }

    const normalizedShipping = getFilterParam(
      shippingOptions,
      nextParams.get("shippingStatus"),
      "all",
    );
    if (normalizedShipping === "all") {
      nextParams.delete("shippingStatus");
    } else {
      nextParams.set("shippingStatus", normalizedShipping);
    }

    const normalizedAssignee = nextParams.get("assignee") ?? "all";
    if (normalizedAssignee === "all") {
      nextParams.delete("assignee");
    }

    const normalizedPage = getPositiveIntParam(nextParams.get("page"), 1);
    if (normalizedPage === 1) {
      nextParams.delete("page");
    } else {
      nextParams.set("page", String(normalizedPage));
    }

    const normalizedLimit = getPositiveIntParam(nextParams.get("limit"), 10);
    if (normalizedLimit === 10) {
      nextParams.delete("limit");
    } else {
      nextParams.set("limit", String(normalizedLimit));
    }

    if (nextParams.toString() !== searchParams.toString()) {
      setSearchParams(nextParams, { replace: true });
    }
  };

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
    updateOrderParams(
      (params) => {
        params.delete("q");
        params.delete("status");
        params.delete("paymentStatus");
        params.delete("shippingStatus");
        params.delete("assignee");
      },
      { resetPage: true },
    );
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
        eyebrow="Bán hàng"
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
        onSearchChange={(value) => {
          updateOrderParams(
            (params) => {
              if (value.trim()) {
                params.set("q", value);
              } else {
                params.delete("q");
              }
            },
            { resetPage: true },
          );
        }}
        onStatusFilterChange={(value) => {
          updateOrderParams(
            (params) => {
              if (value === "all") {
                params.delete("status");
              } else {
                params.set("status", value);
              }
            },
            { resetPage: true },
          );
        }}
        onPaymentFilterChange={(value) => {
          updateOrderParams(
            (params) => {
              if (value === "all") {
                params.delete("paymentStatus");
              } else {
                params.set("paymentStatus", value);
              }
            },
            { resetPage: true },
          );
        }}
        onShippingFilterChange={(value) => {
          updateOrderParams(
            (params) => {
              if (value === "all") {
                params.delete("shippingStatus");
              } else {
                params.set("shippingStatus", value);
              }
            },
            { resetPage: true },
          );
        }}
        onAssigneeFilterChange={(value) => {
          updateOrderParams(
            (params) => {
              if (value === "all") {
                params.delete("assignee");
              } else {
                params.set("assignee", value);
              }
            },
            { resetPage: true },
          );
        }}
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
          updateOrderParams(
            (params) => {
              params.set("limit", String(value));
            },
            { resetPage: true },
          );
        }}
        onPreviousPage={() => {
          updateOrderParams((params) => {
            params.set("page", String(Math.max(page - 1, 1)));
          });
        }}
        onNextPage={() => {
          updateOrderParams((params) => {
            params.set("page", String(page + 1));
          });
        }}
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

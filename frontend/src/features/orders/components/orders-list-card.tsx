import { Copy, MoreHorizontal, Plus, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/empty-state";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import type { OrderRecord } from "@/lib/api-client";
import { formatCurrency, formatDateTime } from "@/lib/order-ui";
import { OrdersTableSkeleton } from "./orders-table-skeleton";
import { getExpectedDeliveryLabel, getOrderCustomerLabel } from "../utils";

type OrdersListCardProps = {
  orders: OrderRecord[];
  pagination?: {
    page: number;
    total: number;
    totalPages: number;
  };
  activeFilterCount: number;
  canCreateOrders: boolean;
  canUpdateOrders: boolean;
  isLoading: boolean;
  errorMessage?: string;
  page: number;
  limit: number;
  assignedNameById: Map<string, string>;
  cancelMutationPending: boolean;
  onCreateOrder: () => void;
  onResetFilters: () => void;
  onLimitChange: (value: number) => void;
  onPreviousPage: () => void;
  onNextPage: () => void;
  onCopyOrderNumber: (orderNumber: string) => Promise<void>;
  onOpenEditDialog: (order: OrderRecord) => void;
  onCancelOrder: (order: OrderRecord) => void;
  canCancelOrder: (order: OrderRecord) => boolean;
};

export function OrdersListCard({
  orders,
  pagination,
  activeFilterCount,
  canCreateOrders,
  canUpdateOrders,
  isLoading,
  errorMessage,
  page,
  limit,
  assignedNameById,
  cancelMutationPending,
  onCreateOrder,
  onResetFilters,
  onLimitChange,
  onPreviousPage,
  onNextPage,
  onCopyOrderNumber,
  onOpenEditDialog,
  onCancelOrder,
  canCancelOrder,
}: OrdersListCardProps) {
  return (
    <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
      <CardHeader>
        <CardTitle className="text-base">Danh sách đơn hàng</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <OrdersTableSkeleton />
        ) : errorMessage ? (
          <StatePanel tone="danger" message={errorMessage} />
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
                <Button variant="outline" onClick={onResetFilters}>
                  Xóa bộ lọc
                </Button>
              ) : (
                <Button onClick={onCreateOrder} disabled={!canCreateOrders}>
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
                              <DropdownMenuItem onClick={() => void onCopyOrderNumber(order.orderNumber)}>
                                <Copy className="size-4" />
                                Sao chép mã đơn
                              </DropdownMenuItem>
                              {canUpdateOrders ? (
                                <DropdownMenuItem onClick={() => onOpenEditDialog(order)}>
                                  Cập nhật trạng thái
                                </DropdownMenuItem>
                              ) : null}
                              {canUpdateOrders ? (
                                <DropdownMenuItem
                                  disabled={!canCancelOrder(order) || cancelMutationPending}
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => onCancelOrder(order)}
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
                <Select value={String(limit)} onValueChange={(value) => onLimitChange(Number.parseInt(value, 10))}>
                  <SelectTrigger id="order-limit" className="w-[84px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                  </SelectContent>
                </Select>

                <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={onPreviousPage}>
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
                  onClick={onNextPage}
                >
                  Tiếp
                </Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

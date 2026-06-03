import { Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { WorkspaceMember } from "@/lib/api-client";
import type { paymentOptions, shippingOptions, statusOptions } from "../utils";

type OrdersFiltersCardProps = {
  search: string;
  statusFilter: (typeof statusOptions)[number];
  paymentFilter: (typeof paymentOptions)[number];
  shippingFilter: (typeof shippingOptions)[number];
  assigneeFilter: string;
  activeFilterCount: number;
  members: WorkspaceMember[];
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (value: (typeof statusOptions)[number]) => void;
  onPaymentFilterChange: (value: (typeof paymentOptions)[number]) => void;
  onShippingFilterChange: (value: (typeof shippingOptions)[number]) => void;
  onAssigneeFilterChange: (value: string) => void;
  onResetFilters: () => void;
};

export function OrdersFiltersCard({
  search,
  statusFilter,
  paymentFilter,
  shippingFilter,
  assigneeFilter,
  activeFilterCount,
  members,
  onSearchChange,
  onStatusFilterChange,
  onPaymentFilterChange,
  onShippingFilterChange,
  onAssigneeFilterChange,
  onResetFilters,
}: OrdersFiltersCardProps) {
  return (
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
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Tìm theo mã đơn, khách hàng hoặc ghi chú"
              aria-label="Tìm kiếm đơn hàng"
              className="pl-9"
            />
          </div>

          <Select value={statusFilter} onValueChange={(value) => onStatusFilterChange(value as typeof statusFilter)}>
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

          <Select value={paymentFilter} onValueChange={(value) => onPaymentFilterChange(value as typeof paymentFilter)}>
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

          <Select value={shippingFilter} onValueChange={(value) => onShippingFilterChange(value as typeof shippingFilter)}>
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

          <Select value={assigneeFilter} onValueChange={onAssigneeFilterChange}>
            <SelectTrigger>
              <SelectValue placeholder="Phụ trách" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả phụ trách</SelectItem>
              <SelectItem value="unassigned">Chưa phân công</SelectItem>
              {members.map((member) => (
                <SelectItem key={member.memberId} value={member.memberId}>
                  {member.name} ({member.role})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {activeFilterCount > 0 ? (
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" onClick={onResetFilters}>
              <SlidersHorizontal className="mr-2 size-4" />
              Đặt lại bộ lọc
            </Button>
          </div>
        ) : null}
      </CardHeader>
    </Card>
  );
}

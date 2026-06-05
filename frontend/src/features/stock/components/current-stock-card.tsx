import type { RefObject } from "react";
import { PackageSearch, Search } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import type { Product, Supplier } from "@/lib/api-client";
import { getInventoryLabel } from "../utils";

type CurrentStockCardProps = {
  suppliers: Supplier[];
  stockSearch: string;
  stockStatusFilter: "all" | "low" | "out";
  stockSupplierFilter: string;
  stockLimit: number;
  stockPagination: {
    page: number;
    total: number;
    totalPages: number;
    items: Product[];
  };
  stockVirtualRows: Array<{ index: number }>;
  stockTopPadding: number;
  stockBottomPadding: number;
  stockTableRef: RefObject<HTMLDivElement | null>;
  supplierNameById: Map<string, string>;
  errorMessage?: string;
  onStockSearchChange: (value: string) => void;
  onStockStatusFilterChange: (value: "all" | "low" | "out") => void;
  onStockSupplierFilterChange: (value: string) => void;
  onStockLimitChange: (value: number) => void;
  onPreviousPage: () => void;
  onNextPage: () => void;
};

export function CurrentStockCard({
  suppliers,
  stockSearch,
  stockStatusFilter,
  stockSupplierFilter,
  stockLimit,
  stockPagination,
  stockVirtualRows,
  stockTopPadding,
  stockBottomPadding,
  stockTableRef,
  supplierNameById,
  errorMessage,
  onStockSearchChange,
  onStockStatusFilterChange,
  onStockSupplierFilterChange,
  onStockLimitChange,
  onPreviousPage,
  onNextPage,
}: CurrentStockCardProps) {
  return (
    <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
      <CardHeader className="space-y-4">
        <div>
          <CardTitle className="text-base">Tồn kho hiện tại</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Tìm nhanh sản phẩm, lọc trạng thái tồn kho và xem theo từng nhà cung cấp.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_220px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={stockSearch}
              onChange={(event) => onStockSearchChange(event.target.value)}
              placeholder="Tìm theo tên, SKU hoặc mã vạch"
              aria-label="Tìm kiếm sản phẩm trong kho"
              className="pl-9"
            />
          </div>

          <Select
            value={stockStatusFilter}
            onValueChange={(value) => onStockStatusFilterChange(value as typeof stockStatusFilter)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Lọc tồn kho" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              <SelectItem value="low">Tồn thấp</SelectItem>
              <SelectItem value="out">Hết hàng</SelectItem>
            </SelectContent>
          </Select>

          <Select value={stockSupplierFilter} onValueChange={onStockSupplierFilterChange}>
            <SelectTrigger>
              <SelectValue placeholder="Lọc theo nhà cung cấp" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả nhà cung cấp</SelectItem>
              {suppliers.map((supplier) => (
                <SelectItem key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        {errorMessage ? (
          <StatePanel tone="danger" message={errorMessage} />
        ) : stockPagination.total === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title="Không có sản phẩm phù hợp"
            description="Thử nới điều kiện tìm kiếm hoặc đổi bộ lọc trạng thái tồn kho/nhà cung cấp."
            className="min-h-[220px]"
            action={
              stockSearch ||
              stockStatusFilter !== "all" ||
              stockSupplierFilter !== "all" ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    onStockSearchChange("");
                    onStockStatusFilterChange("all");
                    onStockSupplierFilterChange("all");
                  }}
                >
                  Xoá bộ lọc
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <Table
              containerRef={stockTableRef}
              containerClassName="max-h-[420px] rounded-2xl border border-border/70"
            >
              <TableHeader className="sticky top-0 z-10 bg-background shadow-[0_1px_0_0_hsl(var(--border))]">
                <TableRow>
                  <TableHead>Sản phẩm</TableHead>
                  <TableHead>Nhà cung cấp</TableHead>
                  <TableHead className="text-right">Số lượng</TableHead>
                  <TableHead>Trạng thái</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stockTopPadding > 0 ? (
                  <TableRow aria-hidden="true">
                    <TableCell colSpan={4} className="p-0" style={{ height: `${stockTopPadding}px` }} />
                  </TableRow>
                ) : null}
                {stockVirtualRows.map((virtualRow) => {
                  const product = stockPagination.items[virtualRow.index];
                  const stockStatus = getInventoryLabel(product);
                  return (
                    <TableRow key={product.id} data-index={virtualRow.index}>
                      <TableCell className="font-medium">{product.name}</TableCell>
                      <TableCell>
                        {product.supplierRef
                          ? (supplierNameById.get(product.supplierRef) ?? product.supplierRef)
                          : "-"}
                      </TableCell>
                      <TableCell className="text-right">{product.currentStock}</TableCell>
                      <TableCell>
                        <StatusPill value={stockStatus.value} label={stockStatus.label} />
                      </TableCell>
                    </TableRow>
                  );
                })}
                {stockBottomPadding > 0 ? (
                  <TableRow aria-hidden="true">
                    <TableCell
                      colSpan={4}
                      className="p-0"
                      style={{ height: `${stockBottomPadding}px` }}
                    />
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                Hiển thị {stockPagination.items.length} / {stockPagination.total} sản phẩm
              </p>

              <div className="flex items-center gap-2">
                <Label htmlFor="stock-limit" className="text-xs text-muted-foreground">
                  Hàng
                </Label>
                <Select value={String(stockLimit)} onValueChange={(value) => onStockLimitChange(Number.parseInt(value, 10))}>
                  <SelectTrigger id="stock-limit" className="w-[84px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                    <SelectItem value="250">250</SelectItem>
                  </SelectContent>
                </Select>

                <Button type="button" variant="outline" size="sm" disabled={stockPagination.page <= 1} onClick={onPreviousPage}>
                  Trước
                </Button>
                <span className="text-sm text-muted-foreground">
                  Trang {stockPagination.page} / {stockPagination.totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={stockPagination.page >= stockPagination.totalPages}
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

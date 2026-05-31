import {
  ArchiveX,
  Boxes,
  EyeOff,
  MoreHorizontal,
  PackageSearch,
  PencilLine,
  Power,
  Trash2,
} from "lucide-react";
import type { Product } from "@/lib/api-client";
import { EmptyState } from "@/components/empty-state";
import { SmartImage } from "@/components/smart-image";
import { StatePanel } from "@/components/state-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, getStockStatus } from "../utils";

type ProductDataTableProps = {
  products: Product[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  page: number;
  limit: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  categoryNameById: Map<string, string>;
  supplierNameById: Map<string, string>;
  isLoading?: boolean;
  errorMessage?: string | null;
  onCreateProduct: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (product: Product) => void;
  onToggleProductActive: (product: Product) => Promise<void> | void;
  onResetFilters: () => void;
  hasFilters: boolean;
  isBusy?: boolean;
  canCreateProduct: boolean;
  canEditProduct: boolean;
  canDeleteProduct: boolean;
  canToggleProductActive: boolean;
};

export function ProductDataTable({
  products,
  pagination,
  page,
  limit,
  onPageChange,
  onLimitChange,
  categoryNameById,
  supplierNameById,
  isLoading = false,
  errorMessage,
  onCreateProduct,
  onEditProduct,
  onDeleteProduct,
  onToggleProductActive,
  onResetFilters,
  hasFilters,
  isBusy = false,
  canCreateProduct,
  canEditProduct,
  canDeleteProduct,
  canToggleProductActive,
}: ProductDataTableProps) {
  return (
    <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="text-base">Bảng sản phẩm</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Giá, tồn kho và trạng thái tập trung tại một nơi.
          </p>
        </div>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <ProductTableSkeleton />
        ) : errorMessage ? (
          <StatePanel tone="danger" message={errorMessage} />
        ) : products.length === 0 ? (
          <EmptyState
            icon={hasFilters ? PackageSearch : ArchiveX}
            title={hasFilters ? "Không tìm thấy sản phẩm" : "Chưa có sản phẩm"}
            description={
              hasFilters
                ? "Thử thay đổi từ khoá tìm kiếm hoặc đặt lại bộ lọc để mở rộng kết quả."
                : "Tạo sản phẩm đầu tiên để bắt đầu quản lý giá và tồn kho."
            }
            action={
              <>
                {hasFilters ? (
                  <Button variant="outline" onClick={onResetFilters}>
                    Đặt lại bộ lọc
                  </Button>
                ) : null}
                <Button onClick={onCreateProduct} disabled={!canCreateProduct}>Tạo sản phẩm</Button>
              </>
            }
          />
        ) : (
          <>
            <div className="overflow-hidden rounded-xl border border-border/70">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sản phẩm</TableHead>
                  <TableHead>Danh mục</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead className="text-right">Giá vốn</TableHead>
                  <TableHead className="text-right">Giá bán</TableHead>
                  <TableHead className="text-right">Tồn kho</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => {
                  const stockStatus = getStockStatus(product.currentStock);
                  return (
                    <TableRow key={product.id}>
                      <TableCell>
                        <div className="flex items-start gap-3">
                          {product.imageUrl ? (
                            <SmartImage
                              src={product.imageUrl}
                              alt={product.name}
                              containerClassName="size-10 rounded-lg border border-border/70"
                              imgClassName="object-cover"
                            />
                          ) : (
                            <div className="rounded-lg border border-border/70 bg-muted/40 p-2">
                              <Boxes className="size-4 text-muted-foreground" />
                            </div>
                          )}
                          <div>
                            <p className="font-medium">{product.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {product.brand ? `${product.brand} • ` : ""}
                              {product.unit ?? "Chưa đặt đơn vị"}
                            </p>
                            {product.supplierRef ? (
                              <p className="text-xs text-muted-foreground">
                                NCC: {supplierNameById.get(product.supplierRef) ?? product.supplierRef}
                              </p>
                            ) : null}
                            <p className="text-xs text-muted-foreground">
                              Tối thiểu {product.minOrderQty} / bước {product.orderQtyStep}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span
                          className="inline-block max-w-[180px] truncate text-sm text-muted-foreground"
                          title={
                            product.categoryId
                              ? categoryNameById.get(product.categoryId) ?? "-"
                              : "-"
                          }
                        >
                          {product.categoryId
                            ? categoryNameById.get(product.categoryId) ?? "-"
                            : "-"}
                        </span>
                      </TableCell>
                      <TableCell>{product.sku ?? "-"}</TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(product.costPrice)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="space-y-1">
                          <p>{formatCurrency(product.currentSellingPrice)}</p>
                          {product.listPrice > product.currentSellingPrice ? (
                            <p className="text-xs text-muted-foreground line-through">
                              {formatCurrency(product.listPrice)}
                            </p>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {product.currentStock}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className={stockStatus.className}>
                            {stockStatus.label}
                          </Badge>
                          <Badge
                            variant="outline"
                            className={
                              product.isActive
                                ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-600"
                                : "border-muted-foreground/30 bg-muted/30 text-muted-foreground"
                            }
                          >
                            {product.isActive ? "Hoạt động" : "Ngưng bán"}
                          </Badge>
                          {product.isPublic ? (
                            <Badge variant="outline" className="border-sky-500/30 bg-sky-500/5 text-sky-600">
                              Công khai
                            </Badge>
                          ) : null}
                          {product.isFeatured ? (
                            <Badge variant="outline" className="border-amber-500/30 bg-amber-500/5 text-amber-600">
                              Nổi bật
                            </Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              size="icon"
                              variant="ghost"
                              disabled={
                                isBusy ||
                                (!canEditProduct && !canDeleteProduct && !canToggleProductActive)
                              }
                            >
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            {canEditProduct ? (
                              <DropdownMenuItem onClick={() => onEditProduct(product)}>
                                <PencilLine className="mr-2 size-4" />
                                Sửa sản phẩm
                              </DropdownMenuItem>
                            ) : null}
                            {canToggleProductActive ? (
                              <DropdownMenuItem
                                onClick={() => void onToggleProductActive(product)}
                              >
                                {product.isActive ? (
                                  <EyeOff className="mr-2 size-4" />
                                ) : (
                                  <Power className="mr-2 size-4" />
                                )}
                                {product.isActive ? "Tạm ngưng bán" : "Kích hoạt bán"}
                              </DropdownMenuItem>
                            ) : null}
                            {canDeleteProduct ? (
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => onDeleteProduct(product)}
                              >
                                <Trash2 className="mr-2 size-4" />
                                Xoá sản phẩm
                              </DropdownMenuItem>
                            ) : null}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
              </Table>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              Hiển thị {products.length} / {pagination.total} sản phẩm
            </p>

            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Hàng</span>
              <select
                value={String(limit)}
                onChange={(event) => onLimitChange(Number.parseInt(event.target.value, 10))}
                className="h-9 rounded-lg border border-border bg-background px-3 text-sm"
              >
                <option value="10">10</option>
                <option value="20">20</option>
                <option value="50">50</option>
              </select>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => onPageChange(Math.max(page - 1, 1))}
              >
                Trước
              </Button>
              <span className="text-sm text-muted-foreground">
                Trang {pagination.page} / {pagination.totalPages || 1}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= (pagination.totalPages || 1)}
                onClick={() => onPageChange(page + 1)}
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

function ProductTableSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 7 }).map((_, index) => (
        <div
          key={`product-row-skeleton-${index}`}
          className="grid grid-cols-[2.2fr_1.4fr_1fr_1fr_1fr_1fr_1.4fr_56px] items-center gap-3 rounded-lg border border-border/60 px-4 py-3"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-lg" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-16" />
          <Skeleton className="ml-auto h-4 w-20" />
          <Skeleton className="ml-auto h-4 w-20" />
          <Skeleton className="ml-auto h-4 w-12" />
          <Skeleton className="h-6 w-32 rounded-full" />
          <Skeleton className="ml-auto size-9 rounded-full" />
        </div>
      ))}
    </div>
  );
}

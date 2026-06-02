import { Minus, PackageSearch, Plus, Search } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatePanel } from "@/components/state-panel";
import { formatCurrency } from "@/lib/order-ui";
import type { Product } from "@/lib/api-client";
import type { PosLine } from "../types";

type PosProductsCardProps = {
  search: string;
  onSearchChange: (value: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  products: Product[];
  productsErrorMessage?: string | null;
  lines: PosLine[];
  onAddProduct: (product: Product) => void;
  onUpdateQty: (productId: string, nextQty: number) => void;
};

export function PosProductsCard({
  search,
  onSearchChange,
  searchInputRef,
  products,
  productsErrorMessage,
  lines,
  onAddProduct,
  onUpdateQty,
}: PosProductsCardProps) {
  return (
    <Card>
      <CardHeader className="space-y-3">
        <CardTitle className="text-base">Chọn sản phẩm</CardTitle>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchInputRef}
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Tìm theo tên / SKU... (F2 để focus, Esc để xóa)"
            aria-label="Tìm kiếm sản phẩm"
            className="pl-9"
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {productsErrorMessage ? (
          <StatePanel tone="danger" message={productsErrorMessage} />
        ) : products.length === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title="Không tìm thấy sản phẩm"
            description="Thử điều chỉnh từ khóa tìm kiếm hoặc tạo thêm sản phẩm trước khi sử dụng POS."
            className="min-h-[260px]"
          />
        ) : (
          <div className="grid gap-2 md:grid-cols-2">
            {products.map((product) => (
              <button
                key={product.id}
                type="button"
                onClick={() => onAddProduct(product)}
                className="rounded-lg border border-border p-3 text-left transition hover:border-primary/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{product.name}</p>
                    <p className="text-sm text-muted-foreground">{product.sku || "Không có SKU"}</p>
                  </div>
                  <span className="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">
                    Tồn {product.currentStock}
                  </span>
                </div>
                <p className="mt-3 text-sm font-medium">{formatCurrency(product.salePrice)}</p>
              </button>
            ))}
          </div>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sản phẩm</TableHead>
              <TableHead className="text-right">Đơn giá</TableHead>
              <TableHead className="text-center">SL</TableHead>
              <TableHead className="text-right">Thành tiền</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-20 text-center text-muted-foreground">
                  Chưa có sản phẩm nào trong đơn hàng.
                </TableCell>
              </TableRow>
            ) : (
              lines.map((line) => (
                <TableRow key={line.productId}>
                  <TableCell className="font-medium">{line.productName}</TableCell>
                  <TableCell className="text-right">{formatCurrency(line.unitPrice)}</TableCell>
                  <TableCell>
                    <div className="flex items-center justify-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-7"
                        onClick={() => onUpdateQty(line.productId, line.quantity - 1)}
                      >
                        <Minus className="size-3" />
                      </Button>
                      <Input
                        value={line.quantity}
                        type="number"
                        min={1}
                        className="h-7 w-14 text-center"
                        onChange={(event) => {
                          const value = Number.parseInt(event.target.value, 10);
                          onUpdateQty(line.productId, Number.isFinite(value) ? value : 1);
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-7"
                        onClick={() => onUpdateQty(line.productId, line.quantity + 1)}
                      >
                        <Plus className="size-3" />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    {formatCurrency(line.unitPrice * line.quantity)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

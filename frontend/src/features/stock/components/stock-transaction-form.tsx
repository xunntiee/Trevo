import type { FormEventHandler } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IntegerInput } from "@/components/integer-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Product, Supplier } from "@/lib/api-client";

type StockTransactionFormProps = {
  productId: string;
  supplierId: string;
  type: "in" | "out" | "adjustment";
  quantity: string;
  notes: string;
  products: Product[];
  suppliers: Supplier[];
  canCreateStockTransactions: boolean;
  isSubmitting: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onProductChange: (value: string) => void;
  onSupplierChange: (value: string) => void;
  onTypeChange: (value: "in" | "out" | "adjustment") => void;
  onQuantityChange: (value: string) => void;
  onNotesChange: (value: string) => void;
};

export function StockTransactionForm({
  productId,
  supplierId,
  type,
  quantity,
  notes,
  products,
  suppliers,
  canCreateStockTransactions,
  isSubmitting,
  onSubmit,
  onProductChange,
  onSupplierChange,
  onTypeChange,
  onQuantityChange,
  onNotesChange,
}: StockTransactionFormProps) {
  return (
    <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
      <CardHeader>
        <CardTitle className="text-base">Tạo giao dịch kho</CardTitle>
        <p className="text-sm text-muted-foreground">
          Giao dịch nhập kho giờ có thể gắn trực tiếp với nhà cung cấp để theo dõi nguồn hàng.
        </p>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={onSubmit}>
          <div className="space-y-2">
            <Label htmlFor="stock-product">Sản phẩm</Label>
            <Select value={productId} onValueChange={onProductChange} required>
              <SelectTrigger id="stock-product">
                <SelectValue placeholder="Chọn sản phẩm" />
              </SelectTrigger>
              <SelectContent>
                {products.map((product) => (
                  <SelectItem key={product.id} value={product.id}>
                    {product.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {type === "in" ? (
            <div className="space-y-2">
              <Label htmlFor="stock-supplier">Nhà cung cấp</Label>
              <Select value={supplierId} onValueChange={onSupplierChange} required>
                <SelectTrigger id="stock-supplier">
                  <SelectValue placeholder="Chọn nhà cung cấp" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Chọn nhà cung cấp</SelectItem>
                  {suppliers.map((supplier) => (
                    <SelectItem key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {suppliers.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Chưa có nhà cung cấp nào. Tạo supplier trước khi ghi nhận nhập kho theo nguồn
                  hàng.
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="stock-type">Loại giao dịch</Label>
              <Select value={type} onValueChange={(value) => onTypeChange(value as typeof type)} required>
                <SelectTrigger id="stock-type">
                  <SelectValue placeholder="Chọn loại" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="in">Nhập kho</SelectItem>
                  <SelectItem value="out">Xuất kho</SelectItem>
                  <SelectItem value="adjustment">Điều chỉnh</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="stock-quantity">Số lượng</Label>
              <IntegerInput
                id="stock-quantity"
                allowNegative={type === "adjustment"}
                value={quantity === "" ? "" : Number(quantity)}
                onChange={(v) => onQuantityChange(v === undefined ? "" : String(v))}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="stock-notes">Ghi chú</Label>
            <Textarea
              id="stock-notes"
              value={notes}
              onChange={(event) => onNotesChange(event.target.value)}
              placeholder="Lý do giao dịch, nội dung điều chỉnh hoặc ghi chú nhận hàng"
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={isSubmitting || !canCreateStockTransactions}>
              {isSubmitting ? "Đang lưu..." : "Tạo giao dịch"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

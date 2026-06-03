import { ArrowDownToLine } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import type { Product, StockTransaction, Supplier } from "@/lib/api-client";
import { formatDateTime } from "@/lib/order-ui";
import { getStockTransactionLabel } from "../utils";

type RecentStockTransactionsCardProps = {
  products: Product[];
  suppliers: Supplier[];
  transactions: StockTransaction[];
  pagination?: {
    page: number;
    total: number;
    totalPages: number;
  };
  transactionProductFilter: string;
  transactionSupplierFilter: string;
  transactionPage: number;
  transactionLimit: number;
  productNameById: Map<string, string>;
  supplierNameById: Map<string, string>;
  errorMessage?: string;
  onTransactionProductFilterChange: (value: string) => void;
  onTransactionSupplierFilterChange: (value: string) => void;
  onTransactionLimitChange: (value: number) => void;
  onPreviousPage: () => void;
  onNextPage: () => void;
};

export function RecentStockTransactionsCard({
  products,
  suppliers,
  transactions,
  pagination,
  transactionProductFilter,
  transactionSupplierFilter,
  transactionPage,
  transactionLimit,
  productNameById,
  supplierNameById,
  errorMessage,
  onTransactionProductFilterChange,
  onTransactionSupplierFilterChange,
  onTransactionLimitChange,
  onPreviousPage,
  onNextPage,
}: RecentStockTransactionsCardProps) {
  return (
    <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
      <CardHeader className="space-y-4">
        <div>
          <CardTitle className="text-base">Giao dịch gần đây</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi lịch sử nhập/xuất kho và lọc riêng các giao dịch theo nhà cung cấp.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <Select value={transactionProductFilter} onValueChange={onTransactionProductFilterChange}>
            <SelectTrigger>
              <SelectValue placeholder="Lọc theo sản phẩm" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả sản phẩm</SelectItem>
              {products.map((product) => (
                <SelectItem key={product.id} value={product.id}>
                  {product.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={transactionSupplierFilter}
            onValueChange={onTransactionSupplierFilterChange}
          >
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
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={ArrowDownToLine}
            title="Chưa có giao dịch kho"
            description="Khi giao dịch kho đầu tiên được ghi nhận, lịch sử giao dịch sẽ hiển thị tại đây."
            className="min-h-[220px]"
          />
        ) : (
          <>
            <div className="overflow-hidden rounded-2xl border border-border/70">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sản phẩm</TableHead>
                    <TableHead>Nhà cung cấp</TableHead>
                    <TableHead>Loại</TableHead>
                    <TableHead className="text-right">SL</TableHead>
                    <TableHead>Ngày tạo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((transaction) => {
                    const transactionLabel = getStockTransactionLabel(transaction.type);
                    return (
                      <TableRow key={transaction.id}>
                        <TableCell className="font-medium">
                          {productNameById.get(transaction.productId) ?? transaction.productId}
                        </TableCell>
                        <TableCell>
                          {transaction.supplierId
                            ? (supplierNameById.get(transaction.supplierId) ?? transaction.supplierId)
                            : "-"}
                        </TableCell>
                        <TableCell>
                          <StatusPill
                            value={transactionLabel.value}
                            label={transactionLabel.label}
                          />
                        </TableCell>
                        <TableCell className="text-right">{transaction.quantity}</TableCell>
                        <TableCell>{formatDateTime(transaction.createdAt)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                Hiển thị {transactions.length} / {pagination?.total ?? 0} giao dịch
              </p>

              <div className="flex items-center gap-2">
                <Label htmlFor="stock-transaction-limit" className="text-xs text-muted-foreground">
                  Hàng
                </Label>
                <Select value={String(transactionLimit)} onValueChange={(value) => onTransactionLimitChange(Number.parseInt(value, 10))}>
                  <SelectTrigger id="stock-transaction-limit" className="w-[84px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                  </SelectContent>
                </Select>

                <Button type="button" variant="outline" size="sm" disabled={transactionPage <= 1} onClick={onPreviousPage}>
                  Trước
                </Button>
                <span className="text-sm text-muted-foreground">
                  Trang {pagination?.page ?? transactionPage} / {pagination?.totalPages ?? 1}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={transactionPage >= (pagination?.totalPages ?? 1)}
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

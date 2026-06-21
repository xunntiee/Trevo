import { ArrowLeft } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { useApiContext } from "@/hooks/use-api-context";
import { getSupplierById, getApiErrorMessage } from "@/lib/api-client";
import { formatCurrency, formatDateTime } from "@/lib/order-ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

function SupplierDetailSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <div className="space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={`supplier-detail-metric-${index}`} className="h-28 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Skeleton className="h-[320px] rounded-2xl" />
        <Skeleton className="h-[320px] rounded-2xl" />
      </div>
    </div>
  );
}

function DetailMetricCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
      <CardContent className="space-y-2 p-5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tracking-tight">{value}</p>
        <p className="text-sm leading-6 text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

export default function SupplierDetailPage() {
  const { supplierId } = useParams();
  const { context, isPending } = useApiContext();

  const supplierDetailQuery = useQuery({
    queryKey: ["supplier-detail", context?.organizationId, supplierId],
    queryFn: async () => {
      if (!context || !supplierId) {
        throw new Error("Missing supplier detail context");
      }
      return getSupplierById(context, supplierId);
    },
    enabled: Boolean(context && supplierId),
  });

  if (isPending || supplierDetailQuery.isLoading) {
    return <SupplierDetailSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Thiếu ngữ cảnh không gian làm việc"
        message="Vui lòng chọn tổ chức trước."
        className="mt-4"
      />
    );
  }

  if (supplierDetailQuery.isError || !supplierDetailQuery.data) {
    return (
      <StatePanel
        tone="danger"
        title="Không tìm thấy nhà cung cấp"
        message={
          supplierDetailQuery.isError
            ? getApiErrorMessage(supplierDetailQuery.error)
            : "Thông tin nhà cung cấp không khả dụng."
        }
        className="mt-4"
      />
    );
  }

  const supplier = supplierDetailQuery.data;

  return (
    <div className="space-y-4 py-4">
      <PageBreadcrumb
        items={[
          { label: "Nhà cung cấp", to: "/suppliers" },
          { label: supplier.name },
        ]}
      />
      <PageHeader
        eyebrow="Mua hàng"
        title={supplier.name}
        description={
          supplier.code
            ? `Mã nhà cung cấp: ${supplier.code}`
            : "Xem chi tiết hồ sơ liên hệ, tồn kho và lịch sử nhập hàng."
        }
        actions={
          <Button asChild variant="outline">
            <Link to="/suppliers">
              <ArrowLeft className="mr-2 size-4" />
              Quay lại danh sách
            </Link>
          </Button>
        }
      />

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Thông tin liên hệ</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Người liên hệ</p>
            <p className="mt-2 text-sm font-medium">{supplier.contactPerson || "-"}</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Số điện thoại</p>
            <p className="mt-2 text-sm font-medium">{supplier.phone || "-"}</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Email</p>
            <p className="mt-2 text-sm font-medium">{supplier.email || "-"}</p>
          </div>
          <div className="rounded-lg border border-border p-3 md:col-span-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Địa chỉ</p>
            <p className="mt-2 text-sm font-medium">{supplier.address || "-"}</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Ghi chú</p>
            <p className="mt-2 text-sm font-medium">{supplier.notes || "-"}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-4">
        <DetailMetricCard
          label="Sản phẩm đang gắn"
          value={String(supplier.activeProductCount)}
          hint="Tổng số sản phẩm đang liên kết với nhà cung cấp này"
        />
        <DetailMetricCard
          label="Tồn kho hiện có"
          value={`${supplier.stockSummary.linkedInventoryUnits}`}
          hint="Tổng số lượng tồn của các sản phẩm thuộc nhà cung cấp"
        />
        <DetailMetricCard
          label="Đã nhập kho"
          value={`${supplier.stockSummary.stockInQuantity}`}
          hint={`${supplier.stockSummary.stockInCount} giao dịch nhập kho được ghi nhận`}
        />
        <DetailMetricCard
          label="Giá trị vốn tồn kho"
          value={formatCurrency(supplier.stockSummary.linkedInventoryCostValue)}
          hint={
            supplier.stockSummary.lastStockInAt
              ? `Lần nhập gần nhất ${formatDateTime(supplier.stockSummary.lastStockInAt)}`
              : "Chưa có giao dịch nhập kho nào"
          }
        />
      </div>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Công nợ phải trả</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Đang phải trả
            </p>
            <p className="mt-2 text-sm font-medium">
              {formatCurrency(supplier.payableSummary.totalPayable)}
            </p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Quá hạn
            </p>
            <p className="mt-2 text-sm font-medium">
              {formatCurrency(supplier.payableSummary.overduePayable)}
            </p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Khoản đang mở
            </p>
            <p className="mt-2 text-sm font-medium">
              {supplier.payableSummary.openPayableCount}
            </p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Kỳ đến hạn gần nhất
            </p>
            <p className="mt-2 text-sm font-medium">
              {supplier.payableSummary.nextDueDate
                ? formatDateTime(supplier.payableSummary.nextDueDate)
                : "-"}
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Sản phẩm đang gắn</CardTitle>
          </CardHeader>
          <CardContent>
            {supplier.linkedProducts.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">Chưa có sản phẩm liên kết nào.</p>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-border/70">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Sản phẩm</TableHead>
                      <TableHead className="text-right">Tồn kho</TableHead>
                      <TableHead className="text-right">Giá vốn</TableHead>
                      <TableHead className="text-right">Giá bán</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {supplier.linkedProducts.map((product) => (
                      <TableRow key={product.id}>
                        <TableCell>
                          <div className="space-y-1">
                            <p className="font-medium">{product.name}</p>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              <span>{product.sku || "Không có SKU"}</span>
                              <Badge variant={product.isActive ? "default" : "secondary"}>
                                {product.isActive ? "Đang bán" : "Ngưng bán"}
                              </Badge>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">{product.currentStock}</TableCell>
                        <TableCell className="text-right">{formatCurrency(product.costPrice)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(product.salePrice)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Lịch sử nhập kho gần đây</CardTitle>
          </CardHeader>
          <CardContent>
            {supplier.recentStockTransactions.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">Chưa có lịch sử nhập kho nào.</p>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-border/70">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Thời gian</TableHead>
                      <TableHead>Sản phẩm</TableHead>
                      <TableHead className="text-right">Số lượng</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {supplier.recentStockTransactions.map((transaction) => (
                      <TableRow key={transaction.id}>
                        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                          {formatDateTime(transaction.createdAt)}
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <p className="font-medium">{transaction.productName}</p>
                            <p className="text-xs text-muted-foreground">
                              {transaction.productSku || "Không có SKU"}
                              {transaction.notes ? ` • ${transaction.notes}` : ""}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          +{transaction.quantity}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

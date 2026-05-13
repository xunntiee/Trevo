import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useApiContext } from "@/hooks/use-api-context";
import { getApiErrorMessage, getOrderDetail } from "@/lib/api-client";
import { formatCurrency, formatDateTime, getCustomerLabel, parseDeliveryInfo } from "@/lib/order-ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function InvoiceSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-8">
      <Skeleton className="h-12 w-60" />
      <Skeleton className="h-[720px] w-full rounded-3xl" />
    </div>
  );
}

export default function OrderInvoicePage() {
  const { orderId } = useParams();
  const { context, isPending } = useApiContext();

  const detailQuery = useQuery({
    queryKey: ["order-invoice", context?.organizationId, orderId],
    queryFn: async () => {
      if (!context || !orderId) {
        throw new Error("Thiếu ngữ cảnh đơn hàng");
      }
      return getOrderDetail(context, orderId);
    },
    enabled: Boolean(context && orderId),
  });

  if (isPending || detailQuery.isLoading) {
    return <InvoiceSkeleton />;
  }

  if (!context || detailQuery.isError || !detailQuery.data) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <p className="text-sm text-destructive">
          {detailQuery.isError
            ? getApiErrorMessage(detailQuery.error)
            : "Thiếu thông tin hoặc dữ liệu hóa đơn."}
        </p>
      </div>
    );
  }

  const order = detailQuery.data;
  const deliveryInfo = parseDeliveryInfo(order.deliveryInfo);

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Button asChild variant="outline">
          <Link to={`/orders/${order.id}`}>
            <ArrowLeft className="mr-2 size-4" />
            Quay lại đơn hàng
          </Link>
        </Button>
        <Button onClick={() => window.print()}>
          <Printer className="mr-2 size-4" />
          In ngay
        </Button>
      </div>

      <Card className="overflow-hidden border-border/70 shadow-sm print:border-0 print:shadow-none">
        <CardContent className="space-y-8 p-6 md:p-10">
          <div className="flex flex-wrap items-start justify-between gap-6 border-b pb-8">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Hóa đơn Trevo</p>
              <h1 className="mt-2 text-3xl font-semibold">{order.organization?.name || "Trevo Workspace"}</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Mã tổ chức: {order.organization?.slug || "internal-workspace"}
              </p>
            </div>
            <div className="space-y-1 text-right">
              <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Mã đơn hàng</p>
              <p className="text-2xl font-semibold">{order.orderNumber}</p>
              <p className="text-sm text-muted-foreground">Ngày xuất {formatDateTime(order.createdAt)}</p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Khách hàng</p>
              <p className="text-lg font-medium">{order.customer?.name || getCustomerLabel(order)}</p>
              <p className="text-sm text-muted-foreground">{order.customer?.phone || deliveryInfo?.recipientPhone || "-"}</p>
              <p className="text-sm text-muted-foreground">{order.customer?.email || "-"}</p>
              <p className="text-sm text-muted-foreground">{order.customer?.address || deliveryInfo?.recipientAddress || "-"}</p>
            </div>
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Giao hàng</p>
              <p className="text-lg font-medium">{deliveryInfo?.recipientName || "Chưa xác định"}</p>
              <p className="text-sm text-muted-foreground">{deliveryInfo?.recipientPhone || "-"}</p>
              <p className="text-sm text-muted-foreground">{deliveryInfo?.recipientAddress || "-"}</p>
              <p className="text-sm text-muted-foreground">
                Ngày giao dự kiến: {deliveryInfo?.expectedDeliveryAt ? formatDateTime(deliveryInfo.expectedDeliveryAt) : "-"}
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/70">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-muted/30">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Sản phẩm</th>
                  <th className="px-4 py-3 text-right font-medium">SL</th>
                  <th className="px-4 py-3 text-right font-medium">Đơn giá</th>
                  <th className="px-4 py-3 text-right font-medium">Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item) => (
                  <tr key={item.id} className="border-t">
                    <td className="px-4 py-3 font-medium">{item.productName}</td>
                    <td className="px-4 py-3 text-right">{item.quantity}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(item.unitPrice)}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-6 md:grid-cols-[1fr_320px]">
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Ghi chú</p>
              <div className="min-h-28 rounded-2xl border border-border/70 bg-muted/10 p-4 text-sm">
                {order.notes || "Đơn hàng không có ghi chú."}
              </div>
            </div>

            <div className="rounded-2xl border border-border/70 bg-muted/10 p-5">
              <div className="space-y-3 text-sm">
                <InvoiceRow label="Tạm tính" value={formatCurrency(order.subtotal)} />
                <InvoiceRow label="Giảm giá" value={formatCurrency(order.discountAmount)} />
                <InvoiceRow label="Phí giao hàng" value={formatCurrency(order.shippingFee)} />
              </div>
              <div className="my-4 border-t" />
              <div className="flex items-center justify-between text-lg font-semibold">
                <span>Tổng cộng</span>
                <span>{formatCurrency(order.total)}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function InvoiceRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

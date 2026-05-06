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
        throw new Error("Missing order context");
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
            : "Missing context or invoice data."}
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
            Back to order
          </Link>
        </Button>
        <Button onClick={() => window.print()}>
          <Printer className="mr-2 size-4" />
          Print now
        </Button>
      </div>

      <Card className="overflow-hidden border-border/70 shadow-sm print:border-0 print:shadow-none">
        <CardContent className="space-y-8 p-6 md:p-10">
          <div className="flex flex-wrap items-start justify-between gap-6 border-b pb-8">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Trevo invoice</p>
              <h1 className="mt-2 text-3xl font-semibold">{order.organization?.name || "Trevo Workspace"}</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Organization slug: {order.organization?.slug || "internal-workspace"}
              </p>
            </div>
            <div className="space-y-1 text-right">
              <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Order number</p>
              <p className="text-2xl font-semibold">{order.orderNumber}</p>
              <p className="text-sm text-muted-foreground">Issued {formatDateTime(order.createdAt)}</p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Bill to</p>
              <p className="text-lg font-medium">{order.customer?.name || getCustomerLabel(order)}</p>
              <p className="text-sm text-muted-foreground">{order.customer?.phone || deliveryInfo?.recipientPhone || "-"}</p>
              <p className="text-sm text-muted-foreground">{order.customer?.email || "-"}</p>
              <p className="text-sm text-muted-foreground">{order.customer?.address || deliveryInfo?.recipientAddress || "-"}</p>
            </div>
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Delivery</p>
              <p className="text-lg font-medium">{deliveryInfo?.recipientName || "Not specified"}</p>
              <p className="text-sm text-muted-foreground">{deliveryInfo?.recipientPhone || "-"}</p>
              <p className="text-sm text-muted-foreground">{deliveryInfo?.recipientAddress || "-"}</p>
              <p className="text-sm text-muted-foreground">
                Expected delivery: {deliveryInfo?.expectedDeliveryAt ? formatDateTime(deliveryInfo.expectedDeliveryAt) : "-"}
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/70">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-muted/30">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Item</th>
                  <th className="px-4 py-3 text-right font-medium">Qty</th>
                  <th className="px-4 py-3 text-right font-medium">Unit price</th>
                  <th className="px-4 py-3 text-right font-medium">Subtotal</th>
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
              <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Notes</p>
              <div className="min-h-28 rounded-2xl border border-border/70 bg-muted/10 p-4 text-sm">
                {order.notes || "No notes were added for this order."}
              </div>
            </div>

            <div className="rounded-2xl border border-border/70 bg-muted/10 p-5">
              <div className="space-y-3 text-sm">
                <InvoiceRow label="Subtotal" value={formatCurrency(order.subtotal)} />
                <InvoiceRow label="Discount" value={formatCurrency(order.discountAmount)} />
                <InvoiceRow label="Shipping fee" value={formatCurrency(order.shippingFee)} />
              </div>
              <div className="my-4 border-t" />
              <div className="flex items-center justify-between text-lg font-semibold">
                <span>Total</span>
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

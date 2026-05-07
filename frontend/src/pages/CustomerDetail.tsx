import { ArrowLeft } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
import { useApiContext } from "@/hooks/use-api-context";
import { getApiErrorMessage, getCustomerDetail } from "@/lib/api-client";
import { formatCurrency, formatDateTime } from "@/lib/order-ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-sm font-medium">{value}</p>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-10 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
      </div>
      <Skeleton className="h-40 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  );
}

export default function CustomerDetailPage() {
  const { customerId } = useParams();
  const { context, isPending } = useApiContext();

  const detailQuery = useQuery({
    queryKey: ["customer-detail", context?.organizationId, customerId],
    queryFn: async () => {
      if (!context || !customerId) {
        throw new Error("Missing context or customerId");
      }
      return getCustomerDetail(context, customerId);
    },
    enabled: Boolean(context && customerId),
  });

  if (isPending || detailQuery.isLoading) {
    return <DetailSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Missing workspace context"
        message="Select an organization before opening customer detail."
        className="mt-4"
      />
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <StatePanel
        tone="danger"
        title="Customer detail unavailable"
        message={
          detailQuery.isError
            ? getApiErrorMessage(detailQuery.error)
            : "Customer details are not available."
        }
        className="mt-4"
      />
    );
  }

  const { customer, recentOrders } = detailQuery.data;

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Customer detail"
        title={customer.name}
        description="Review the customer's primary contact profile and move directly into their recent order history."
        actions={
          <Button asChild variant="outline">
            <Link to="/customers">
              <ArrowLeft className="mr-2 size-4" />
              Back to customers
            </Link>
          </Button>
        }
      />

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Contact profile</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <InfoItem label="Ma khach" value={customer.customerCode || "-"} />
          <InfoItem label="Loai khach" value={customer.customerType || "-"} />
          <InfoItem label="Trang thai" value={customer.status || "-"} />
          <InfoItem label="Nguoi lien he" value={customer.contactPerson || "-"} />
          <InfoItem label="So dien thoai" value={customer.phone || "-"} />
          <InfoItem label="Email" value={customer.email || "-"} />
          <InfoItem label="Cong ty" value={customer.companyName || "-"} />
          <InfoItem label="Ma so thue" value={customer.taxCode || "-"} />
          <InfoItem label="Dia chi" value={customer.address || "-"} />
          <InfoItem label="Kenh nguon" value={customer.sourceChannel || "-"} />
          <InfoItem label="PT thanh toan ua thich" value={customer.preferredPaymentMethod || "-"} />
          <InfoItem label="Hang loyalty" value={customer.loyaltyTier || "-"} />
          <InfoItem label="Diem loyalty" value={String(customer.loyaltyPoints ?? 0)} />
          <InfoItem label="Cong no hien tai" value={formatCurrency(customer.currentDebt ?? 0)} />
          <InfoItem label="Han muc cong no" value={formatCurrency(customer.creditLimit ?? 0)} />
          <InfoItem label="Ghi chu" value={customer.notes || "-"} />
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Commercial summary</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          <InfoItem label="Tong so don" value={String(detailQuery.data.stats.orderCount)} />
          <InfoItem
            label="Lifetime value"
            value={formatCurrency(detailQuery.data.stats.lifetimeValue)}
          />
          <InfoItem
            label="Lan mua gan nhat"
            value={
              detailQuery.data.stats.lastOrderAt
                ? formatDateTime(detailQuery.data.stats.lastOrderAt)
                : "-"
            }
          />
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Don hang gan day</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ma don</TableHead>
                <TableHead>Ngay tao</TableHead>
                <TableHead className="text-right">Tong tien</TableHead>
                <TableHead>Thanh toan</TableHead>
                <TableHead>Van chuyen</TableHead>
                <TableHead>Trang thai</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-20 text-center text-muted-foreground">
                    Khach hang chua co don hang.
                  </TableCell>
                </TableRow>
              ) : (
                recentOrders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-medium">
                      <Link to={`/orders/${order.id}`} className="hover:underline">
                        {order.orderNumber}
                      </Link>
                    </TableCell>
                    <TableCell>{formatDateTime(order.createdAt)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(order.total)}</TableCell>
                    <TableCell>
                      <StatusPill value={order.paymentStatus} />
                    </TableCell>
                    <TableCell>
                      <StatusPill value={order.shippingStatus} />
                    </TableCell>
                    <TableCell>
                      <StatusPill value={order.status} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

import { ArrowLeft } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { useApiContext } from "@/hooks/use-api-context";
import { getApiErrorMessage, getCustomerDetail } from "@/lib/api-client";
import { formatCurrency, formatDateTime, statusBadgeClass } from "@/lib/order-ui";
import { Badge } from "@/components/ui/badge";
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
      <div className="rounded-xl border border-border bg-card p-6">
        <p className="text-sm text-destructive">
          Missing workspace context. Please select an organization first.
        </p>
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <Card className="mt-4">
        <CardContent className="py-8">
          <p className="text-sm text-destructive">
            {detailQuery.isError
              ? getApiErrorMessage(detailQuery.error)
              : "Customer details are not available."}
          </p>
        </CardContent>
      </Card>
    );
  }

  const { customer, recentOrders } = detailQuery.data;

  return (
    <div className="space-y-4 py-4">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="icon">
          <Link to="/customers">
            <ArrowLeft className="size-4" />
          </Link>
        </Button>
        <div>
          <h2 className="text-xl font-semibold">Chi tiet khach hang</h2>
          <p className="text-sm text-muted-foreground">Thong tin lien he va don gan day</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{customer.name}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <InfoItem label="So dien thoai" value={customer.phone || "-"} />
          <InfoItem label="Email" value={customer.email || "-"} />
          <InfoItem label="Dia chi" value={customer.address || "-"} />
          <InfoItem label="Ghi chu" value={customer.notes || "-"} />
        </CardContent>
      </Card>

      <Card>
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
                      <Badge variant="outline" className={statusBadgeClass(order.paymentStatus)}>
                        {order.paymentStatus}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={statusBadgeClass(order.shippingStatus)}>
                        {order.shippingStatus}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={statusBadgeClass(order.status)}>
                        {order.status}
                      </Badge>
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

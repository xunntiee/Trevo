import { ArrowLeft } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { useApiContext } from "@/hooks/use-api-context";
import { getApiErrorMessage, getCustomerDetail } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function statusBadgeClass(status: string) {
  if (status === "paid" || status === "completed" || status === "confirmed") {
    return "border-emerald-500/40 text-emerald-600 bg-emerald-500/5";
  }
  if (status === "cancelled" || status === "failed" || status === "returned") {
    return "border-red-500/40 text-red-600 bg-red-500/5";
  }
  if (status === "shipping") {
    return "border-blue-500/40 text-blue-600 bg-blue-500/5";
  }
  return "border-amber-500/40 text-amber-600 bg-amber-500/5";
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

  if (isPending) {
    return <p className="text-sm text-muted-foreground">Loading workspace context...</p>;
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

      {detailQuery.isLoading ? (
        <Card>
          <CardContent className="py-8">
            <p className="text-sm text-muted-foreground">Loading customer details...</p>
          </CardContent>
        </Card>
      ) : detailQuery.isError ? (
        <Card>
          <CardContent className="py-8">
            <p className="text-sm text-destructive">{getApiErrorMessage(detailQuery.error)}</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>{detailQuery.data?.customer.name}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              <InfoItem label="So dien thoai" value={detailQuery.data?.customer.phone || "-"} />
              <InfoItem label="Email" value={detailQuery.data?.customer.email || "-"} />
              <InfoItem label="Dia chi" value={detailQuery.data?.customer.address || "-"} />
              <InfoItem label="Ghi chu" value={detailQuery.data?.customer.notes || "-"} />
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
                  {(detailQuery.data?.recentOrders ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-20 text-center text-muted-foreground">
                        Khach hang chua co don hang.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (detailQuery.data?.recentOrders ?? []).map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="font-medium">{order.orderNumber}</TableCell>
                        <TableCell>{formatDate(order.createdAt)}</TableCell>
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
        </>
      )}
    </div>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-sm font-medium">{value}</p>
    </div>
  );
}

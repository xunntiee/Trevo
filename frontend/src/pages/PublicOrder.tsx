import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ShoppingBag } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { publicOrderFormSchema } from "@/lib/form-schemas";
import { formatCurrency } from "@/lib/order-ui";
import {
  createPublicOrder,
  getApiErrorMessage,
  getPublicOrderStatus,
  initPublicPayment,
  listPublicStoreProducts,
  mockPublicPaymentCallback,
} from "@/lib/api-client";

function PublicSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
      <Skeleton className="h-44 rounded-2xl" />
      <Skeleton className="h-[520px] rounded-2xl" />
    </div>
  );
}

function getFieldErrors(error: { issues: Array<{ path: PropertyKey[]; message: string }> }) {
  const nextErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !nextErrors[key]) {
      nextErrors[key] = issue.message;
    }
  }
  return nextErrors;
}

export default function PublicOrderPage() {
  const { orgSlug, orderId } = useParams();
  const navigate = useNavigate();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [trackingOrderId, setTrackingOrderId] = useState(orderId ?? "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setTrackingOrderId(orderId ?? "");
  }, [orderId]);

  const productsQuery = useQuery({
    queryKey: ["public-products", orgSlug],
    queryFn: async () => {
      if (!orgSlug) {
        throw new Error("Missing store slug");
      }
      return listPublicStoreProducts(orgSlug);
    },
    enabled: Boolean(orgSlug),
  });

  const selectedItems = useMemo(() => {
    const products = productsQuery.data?.products ?? [];
    return products
      .map((product) => {
        const quantity = quantities[product.id] ?? 0;
        if (!Number.isInteger(quantity) || quantity <= 0) {
          return null;
        }

        return {
          productId: product.id,
          name: product.name,
          quantity,
          unitPrice: product.salePrice,
          subtotal: product.salePrice * quantity,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [productsQuery.data, quantities]);

  const total = selectedItems.reduce((sum, item) => sum + item.subtotal, 0);

  const createOrderMutation = useMutation({
    mutationFn: async (payload: {
      customerName: string;
      customerPhone: string;
      customerAddress: string;
      notes?: string;
      items: Array<{ productId: string; quantity: number }>;
    }) => {
      if (!orgSlug) {
        throw new Error("Missing store slug");
      }
      return createPublicOrder(orgSlug, payload);
    },
    onSuccess: (created) => {
      toast.success("Dat hang thanh cong");
      setTrackingOrderId(created.id);
      navigate(`/${orgSlug}/order/${created.id}`, { replace: true });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const mockPayMutation = useMutation({
    mutationFn: async () => {
      if (!orgSlug || !trackingOrderId) {
        throw new Error("Missing payment context");
      }
      const init = await initPublicPayment(orgSlug, trackingOrderId);
      return mockPublicPaymentCallback({
        paymentToken: init.paymentToken,
        status: "paid",
      });
    },
    onSuccess: async () => {
      toast.success("Da mo phong thanh toan thanh cong");
      await orderStatusQuery.refetch();
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const orderStatusQuery = useQuery({
    queryKey: ["public-order-status", orgSlug, trackingOrderId],
    queryFn: async () => {
      if (!orgSlug || !trackingOrderId) {
        throw new Error("Missing status context");
      }
      return getPublicOrderStatus(orgSlug, trackingOrderId);
    },
    enabled: Boolean(orgSlug && trackingOrderId),
    refetchInterval: (query) => {
      const paymentStatus = query.state.data?.paymentStatus;
      if (paymentStatus === "paid" || paymentStatus === "failed" || paymentStatus === "refunded") {
        return false;
      }
      return 3000;
    },
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsed = publicOrderFormSchema.safeParse({
      customerName,
      customerPhone,
      customerAddress,
      notes,
      items: selectedItems.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
    });

    if (!parsed.success) {
      setFieldErrors(getFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    createOrderMutation.mutate({
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone,
      customerAddress: parsed.data.customerAddress,
      notes: parsed.data.notes ?? undefined,
      items: parsed.data.items,
    });
  };

  if (!orgSlug) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <p className="text-sm text-destructive">Lien ket dat hang khong hop le.</p>
      </div>
    );
  }

  if (productsQuery.isLoading) {
    return <PublicSkeleton />;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
      <Card className="overflow-hidden border-border/70 bg-gradient-to-br from-white to-muted/20">
        <CardHeader>
          <CardTitle>
            Dat hang cong khai - {productsQuery.data?.organization.name ?? orgSlug}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Browse products, place an order, and track payment status in one public flow.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <form className="grid gap-3 md:grid-cols-2" onSubmit={onSubmit}>
            <div className="space-y-2">
              <Label htmlFor="customer-name">Ten khach hang</Label>
              <Input
                id="customer-name"
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                required
              />
              {fieldErrors.customerName ? <p className="text-xs text-destructive">{fieldErrors.customerName}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer-phone">So dien thoai</Label>
              <Input
                id="customer-phone"
                value={customerPhone}
                onChange={(event) => setCustomerPhone(event.target.value)}
                required
              />
              {fieldErrors.customerPhone ? <p className="text-xs text-destructive">{fieldErrors.customerPhone}</p> : null}
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="customer-address">Dia chi</Label>
              <Input
                id="customer-address"
                value={customerAddress}
                onChange={(event) => setCustomerAddress(event.target.value)}
                required
              />
              {fieldErrors.customerAddress ? <p className="text-xs text-destructive">{fieldErrors.customerAddress}</p> : null}
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="customer-notes">Ghi chu (khong bat buoc)</Label>
              <Input
                id="customer-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>

            <div className="md:col-span-2">
              {productsQuery.isError ? (
                <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
                  {getApiErrorMessage(productsQuery.error)}
                </div>
              ) : (productsQuery.data?.products ?? []).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border/70 bg-muted/20 p-8 text-center">
                  <ShoppingBag className="mx-auto size-9 text-muted-foreground" />
                  <h3 className="mt-3 text-base font-medium">No public products available</h3>
                  <p className="mt-2 text-sm text-muted-foreground">
                    This store has not published any products yet.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>San pham</TableHead>
                      <TableHead>Gia</TableHead>
                      <TableHead className="text-right">So luong</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {productsQuery.data?.products.map((product) => (
                      <TableRow key={product.id}>
                        <TableCell>
                          <div className="font-medium">{product.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {product.categoryName ?? "Chua phan loai"}
                          </div>
                        </TableCell>
                        <TableCell>{formatCurrency(product.salePrice)}</TableCell>
                        <TableCell className="text-right">
                          <Input
                            type="number"
                            min={0}
                            step={1}
                            value={quantities[product.id] ?? 0}
                            onChange={(event) =>
                              setQuantities((prev) => ({
                                ...prev,
                                [product.id]: Number.parseInt(event.target.value || "0", 10) || 0,
                              }))
                            }
                            className="ml-auto w-24"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>

            <div className="md:col-span-2 flex items-center justify-between rounded-md border border-border p-3">
              <div className="text-sm text-muted-foreground">
                So mat hang: <span className="font-medium text-foreground">{selectedItems.length}</span>
              </div>
              <div className="text-base font-semibold">{formatCurrency(total)}</div>
            </div>

            <div className="md:col-span-2">
              <Button type="submit" disabled={createOrderMutation.isPending}>
                {createOrderMutation.isPending ? "Dang tao don..." : "Dat hang"}
              </Button>
              {fieldErrors.items ? <p className="mt-2 text-xs text-destructive">{fieldErrors.items}</p> : null}
            </div>
          </form>
        </CardContent>
      </Card>

      {trackingOrderId ? (
        <Card>
          <CardHeader>
            <CardTitle>Theo doi don hang</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {orderStatusQuery.isLoading ? (
              <p className="text-sm text-muted-foreground">Dang tai trang thai don...</p>
            ) : orderStatusQuery.isError ? (
              <p className="text-sm text-destructive">{getApiErrorMessage(orderStatusQuery.error)}</p>
            ) : (
              <>
                <p className="text-sm">
                  Ma don: <span className="font-medium">{orderStatusQuery.data?.orderNumber}</span>
                </p>
                <div className="flex flex-wrap gap-2 text-sm">
                  <Badge variant="outline">Don: {orderStatusQuery.data?.status}</Badge>
                  <Badge variant="outline">Thanh toan: {orderStatusQuery.data?.paymentStatus}</Badge>
                  <Badge variant="outline">Giao hang: {orderStatusQuery.data?.shippingStatus}</Badge>
                </div>
                <p className="text-sm">
                  Tong tien: <span className="font-medium">{formatCurrency(orderStatusQuery.data?.total ?? 0)}</span>
                </p>
                {orderStatusQuery.data?.paymentStatus !== "paid" ? (
                  <Button
                    variant="outline"
                    onClick={() => mockPayMutation.mutate()}
                    disabled={mockPayMutation.isPending}
                  >
                    {mockPayMutation.isPending ? "Dang xu ly..." : "Mo phong thanh toan"}
                  </Button>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

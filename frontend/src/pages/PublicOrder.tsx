import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ShoppingBag, Wallet } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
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
    <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6">
      <Skeleton className="h-44 rounded-3xl" />
      <div className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <Skeleton className="h-[760px] rounded-2xl" />
        <Skeleton className="h-[760px] rounded-2xl" />
      </div>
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
      toast.success("Order placed successfully");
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
      toast.success("Payment simulated successfully");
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
        <StatePanel tone="danger" title="Invalid order link" message="This public order URL is missing the organization slug." />
      </div>
    );
  }

  if (productsQuery.isLoading) {
    return <PublicSkeleton />;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6">
      <Card className="overflow-hidden border-border/70 bg-gradient-to-br from-background via-background to-muted/20 shadow-sm shadow-black/[0.03]">
        <CardContent className="p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="space-y-2">
              <Badge variant="outline" className="rounded-full px-3 py-1 text-xs uppercase tracking-[0.24em]">
                Public ordering
              </Badge>
              <div>
                <h1 className="text-3xl font-semibold tracking-tight">
                  {productsQuery.data?.organization.name ?? orgSlug}
                </h1>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                  Browse published products, submit a delivery request, and track payment status from a single external order page.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/80 px-4 py-3 text-sm">
              <p className="text-muted-foreground">Published products</p>
              <p className="mt-1 text-2xl font-semibold">{productsQuery.data?.products.length ?? 0}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Choose products</CardTitle>
            <p className="text-sm text-muted-foreground">
              Select quantities directly from the published catalog before submitting buyer information.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {productsQuery.isError ? (
              <StatePanel tone="danger" message={getApiErrorMessage(productsQuery.error)} />
            ) : (productsQuery.data?.products ?? []).length === 0 ? (
              <EmptyState
                icon={ShoppingBag}
                title="No public products available"
                description="This store has not published any products yet. Check back later or contact the seller directly."
              />
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {productsQuery.data?.products.map((product) => (
                  <div
                    key={product.id}
                    className="rounded-2xl border border-border/70 bg-background/80 p-4 shadow-sm shadow-black/[0.02]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="size-12 rounded-xl border border-border/70 object-cover"
                          />
                        ) : null}
                        <div>
                        <p className="font-medium">{product.name}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {product.categoryName ?? "Chua phan loai"}
                        </p>
                          <p className="text-xs text-muted-foreground">
                            Min {product.minOrderQty} / step {product.orderQtyStep}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <Badge variant="secondary">{formatCurrency(product.salePrice)}</Badge>
                        {product.listPrice > product.salePrice ? (
                          <p className="mt-1 text-xs text-muted-foreground line-through">
                            {formatCurrency(product.listPrice)}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-4 flex items-end justify-between gap-3">
                      <div className="text-sm text-muted-foreground">
                        <p>So luong chon</p>
                      </div>
                      <Input
                        type="number"
                        min={0}
                        step={product.orderQtyStep}
                        value={quantities[product.id] ?? 0}
                        onChange={(event) =>
                          setQuantities((prev) => ({
                            ...prev,
                            [product.id]: Number.parseInt(event.target.value || "0", 10) || 0,
                          }))
                        }
                        className="w-24 text-right"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Buyer information</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={onSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="customer-name">Customer name</Label>
                  <Input
                    id="customer-name"
                    value={customerName}
                    onChange={(event) => setCustomerName(event.target.value)}
                    required
                  />
                  {fieldErrors.customerName ? <p className="text-xs text-destructive">{fieldErrors.customerName}</p> : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="customer-phone">Phone number</Label>
                  <Input
                    id="customer-phone"
                    value={customerPhone}
                    onChange={(event) => setCustomerPhone(event.target.value)}
                    required
                  />
                  {fieldErrors.customerPhone ? <p className="text-xs text-destructive">{fieldErrors.customerPhone}</p> : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="customer-address">Delivery address</Label>
                  <Textarea
                    id="customer-address"
                    value={customerAddress}
                    onChange={(event) => setCustomerAddress(event.target.value)}
                    required
                    placeholder="Enter the full delivery address"
                  />
                  {fieldErrors.customerAddress ? <p className="text-xs text-destructive">{fieldErrors.customerAddress}</p> : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="customer-notes">Notes</Label>
                  <Textarea
                    id="customer-notes"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Optional delivery notes or order requests"
                  />
                </div>

                <div className="rounded-2xl border border-border/70 bg-muted/10 p-4">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-muted-foreground">Selected items</span>
                    <span className="font-medium">{selectedItems.length}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <span className="text-sm text-muted-foreground">Estimated total</span>
                    <span className="text-lg font-semibold">{formatCurrency(total)}</span>
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={createOrderMutation.isPending}>
                  {createOrderMutation.isPending ? "Creating order..." : "Place order"}
                </Button>
                {fieldErrors.items ? <p className="text-xs text-destructive">{fieldErrors.items}</p> : null}
              </form>
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Selected items</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {selectedItems.length === 0 ? (
                <EmptyState
                  icon={Wallet}
                  title="Cart is empty"
                  description="Choose at least one product and quantity before submitting the order."
                  className="min-h-[220px]"
                />
              ) : (
                selectedItems.map((item) => (
                  <div
                    key={item.productId}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-border/70 p-4"
                  >
                    <div>
                      <p className="font-medium">{item.name}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {item.quantity} x {formatCurrency(item.unitPrice)}
                      </p>
                    </div>
                    <p className="font-semibold">{formatCurrency(item.subtotal)}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {trackingOrderId ? (
            <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
              <CardHeader>
                <CardTitle className="text-base">Track order</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {orderStatusQuery.isLoading ? (
                  <Skeleton className="h-28 rounded-2xl" />
                ) : orderStatusQuery.isError ? (
                  <StatePanel tone="danger" message={getApiErrorMessage(orderStatusQuery.error)} />
                ) : (
                  <>
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">Order number</p>
                      <p className="font-semibold">{orderStatusQuery.data?.orderNumber}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <StatusPill value={orderStatusQuery.data?.status ?? "pending"} />
                      <StatusPill value={orderStatusQuery.data?.paymentStatus ?? "pending"} />
                      <StatusPill value={orderStatusQuery.data?.shippingStatus ?? "pending"} />
                    </div>
                    <div className="rounded-2xl border border-border/70 bg-muted/10 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm text-muted-foreground">Total</span>
                        <span className="text-lg font-semibold">
                          {formatCurrency(orderStatusQuery.data?.total ?? 0)}
                        </span>
                      </div>
                    </div>
                    {orderStatusQuery.data?.paymentStatus !== "paid" ? (
                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => mockPayMutation.mutate()}
                        disabled={mockPayMutation.isPending}
                      >
                        {mockPayMutation.isPending ? "Processing..." : "Simulate payment"}
                      </Button>
                    ) : null}
                  </>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

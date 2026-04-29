import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  createPublicOrder,
  getApiErrorMessage,
  getPublicOrderStatus,
  listPublicStoreProducts,
} from "@/lib/api-client";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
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
      toast.success("Order created successfully");
      setTrackingOrderId(created.id);
      navigate(`/${orgSlug}/order/${created.id}`, { replace: true });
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

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (customerName.trim().length < 2) {
      toast.error("Please enter a valid customer name");
      return;
    }
    if (customerPhone.trim().length < 5) {
      toast.error("Please enter a valid phone number");
      return;
    }
    if (customerAddress.trim().length < 5) {
      toast.error("Please enter a valid address");
      return;
    }
    if (selectedItems.length === 0) {
      toast.error("Please choose at least one product");
      return;
    }

    createOrderMutation.mutate({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerAddress: customerAddress.trim(),
      notes: notes.trim() || undefined,
      items: selectedItems.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
    });
  };

  if (!orgSlug) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <p className="text-sm text-destructive">Invalid order link.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
      <Card>
        <CardHeader>
          <CardTitle>Public Order - {productsQuery.data?.organization.name ?? orgSlug}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form className="grid gap-3 md:grid-cols-2" onSubmit={onSubmit}>
            <div className="space-y-2">
              <Label htmlFor="customer-name">Customer Name</Label>
              <Input
                id="customer-name"
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer-phone">Phone</Label>
              <Input
                id="customer-phone"
                value={customerPhone}
                onChange={(event) => setCustomerPhone(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="customer-address">Address</Label>
              <Input
                id="customer-address"
                value={customerAddress}
                onChange={(event) => setCustomerAddress(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="customer-notes">Notes (optional)</Label>
              <Input
                id="customer-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>

            <div className="md:col-span-2">
              {productsQuery.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading products...</p>
              ) : productsQuery.isError ? (
                <p className="text-sm text-destructive">{getApiErrorMessage(productsQuery.error)}</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {productsQuery.data?.products.map((product) => (
                      <TableRow key={product.id}>
                        <TableCell>
                          <div className="font-medium">{product.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {product.categoryName ?? "Uncategorized"}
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
                Items: <span className="font-medium text-foreground">{selectedItems.length}</span>
              </div>
              <div className="text-base font-semibold">{formatCurrency(total)}</div>
            </div>

            <div className="md:col-span-2">
              <Button type="submit" disabled={createOrderMutation.isPending}>
                {createOrderMutation.isPending ? "Creating order..." : "Place Order"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {trackingOrderId ? (
        <Card>
          <CardHeader>
            <CardTitle>Order Tracking</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {orderStatusQuery.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading order status...</p>
            ) : orderStatusQuery.isError ? (
              <p className="text-sm text-destructive">{getApiErrorMessage(orderStatusQuery.error)}</p>
            ) : (
              <>
                <p className="text-sm">
                  Order: <span className="font-medium">{orderStatusQuery.data?.orderNumber}</span>
                </p>
                <div className="flex flex-wrap gap-2 text-sm">
                  <Badge variant="outline">Status: {orderStatusQuery.data?.status}</Badge>
                  <Badge variant="outline">
                    Payment: {orderStatusQuery.data?.paymentStatus}
                  </Badge>
                  <Badge variant="outline">
                    Shipping: {orderStatusQuery.data?.shippingStatus}
                  </Badge>
                </div>
                <p className="text-sm">
                  Total:{" "}
                  <span className="font-medium">
                    {formatCurrency(orderStatusQuery.data?.total ?? 0)}
                  </span>
                </p>
              </>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

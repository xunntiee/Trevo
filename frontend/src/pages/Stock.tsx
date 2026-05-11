import { type FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpFromLine, Boxes, PackageSearch, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  createStockTransaction,
  getApiErrorMessage,
  listProducts,
  listStockTransactions,
} from "@/lib/api-client";
import { formatDateTime } from "@/lib/order-ui";

function StockSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-36 rounded-3xl" />
      <div className="grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
        <Skeleton className="h-[460px] rounded-2xl" />
        <Skeleton className="h-[460px] rounded-2xl" />
      </div>
    </div>
  );
}

export default function StockPage() {
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canViewStock = can("stock", "view") && can("product", "view");
  const canCreateStockTransactions = can("stock", "create");
  const [productId, setProductId] = useState("");
  const [type, setType] = useState<"in" | "out" | "adjustment">("in");
  const [quantity, setQuantity] = useState("1");
  const [notes, setNotes] = useState("");

  const productsQuery = useQuery({
    queryKey: ["products", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listProducts(context);
    },
    enabled: Boolean(context && canViewStock),
  });

  const transactionsQuery = useQuery({
    queryKey: ["stock-transactions", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listStockTransactions(context);
    },
    enabled: Boolean(context && canViewStock),
  });

  const createMutation = useMutation({
    mutationFn: async (payload: {
      productId: string;
      type: "in" | "out" | "adjustment";
      quantity: number;
      notes?: string;
    }) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return createStockTransaction(context, payload);
    },
    onSuccess: async () => {
      toast.success("Stock transaction created");
      setQuantity("1");
      setNotes("");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["products", context?.organizationId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["stock-transactions", context?.organizationId],
        }),
      ]);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const productNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const product of productsQuery.data ?? []) {
      map.set(product.id, product.name);
    }
    return map;
  }, [productsQuery.data]);

  const totalUnits = useMemo(
    () => (productsQuery.data ?? []).reduce((sum, product) => sum + product.currentStock, 0),
    [productsQuery.data],
  );
  const lowStockCount = useMemo(
    () => (productsQuery.data ?? []).filter((product) => product.currentStock <= 10).length,
    [productsQuery.data],
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!productId) {
      toast.error("Please select a product");
      return;
    }

    const quantityValue = Number(quantity);
    if (!Number.isInteger(quantityValue) || quantityValue === 0) {
      toast.error("Quantity must be a non-zero integer");
      return;
    }

    if ((type === "in" || type === "out") && quantityValue < 0) {
      toast.error("Use positive quantity for IN and OUT movements");
      return;
    }

    createMutation.mutate({
      productId,
      type,
      quantity: quantityValue,
      notes: notes.trim() || undefined,
    });
  };

  if (isPending || accessPending || productsQuery.isLoading || transactionsQuery.isLoading) {
    return <StockSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Missing workspace context"
        message="Select an organization before working with stock controls."
        className="mt-4"
      />
    );
  }

  if (!canViewStock) {
    return (
      <StatePanel
        tone="danger"
        title="Khong co quyen xem kho"
        message="Trang kho can quyen xem ton kho va san pham."
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Inventory"
        title="Stock control desk"
        description="Record inbound, outbound, and adjustment movements while keeping current stock and transaction history visible side by side."
      />

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard
          icon={Boxes}
          label="Tracked products"
          value={String(productsQuery.data?.length ?? 0)}
          hint="Catalog items currently participating in stock control"
        />
        <MetricCard
          icon={ArrowUpFromLine}
          label="Units on hand"
          value={String(totalUnits)}
          hint="Combined on-hand quantity across all products"
        />
        <MetricCard
          icon={SlidersHorizontal}
          label="Low stock watch"
          value={String(lowStockCount)}
          hint="Products at or below the current alert threshold of 10 units"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Create stock transaction</CardTitle>
            <p className="text-sm text-muted-foreground">
              Use this panel for manual inventory movements during operations or demo recovery.
            </p>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="stock-product">Product</Label>
                <Select value={productId} onValueChange={setProductId} required>
                  <SelectTrigger id="stock-product">
                    <SelectValue placeholder="Select a product" />
                  </SelectTrigger>
                  <SelectContent>
                    {(productsQuery.data ?? []).map((product) => (
                      <SelectItem key={product.id} value={product.id}>
                        {product.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="stock-type">Movement type</Label>
                  <Select
                    value={type}
                    onValueChange={(value) => setType(value as "in" | "out" | "adjustment")}
                    required
                  >
                    <SelectTrigger id="stock-type">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="in">IN</SelectItem>
                      <SelectItem value="out">OUT</SelectItem>
                      <SelectItem value="adjustment">ADJUSTMENT</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="stock-quantity">Quantity</Label>
                  <Input
                    id="stock-quantity"
                    type="number"
                    step={1}
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="stock-notes">Notes</Label>
                <Textarea
                  id="stock-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Why this transaction happened, who requested it, or what it corrects"
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={createMutation.isPending || !canCreateStockTransactions}>
                  {createMutation.isPending ? "Saving..." : "Create transaction"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Current quantities</CardTitle>
            </CardHeader>
            <CardContent>
              {productsQuery.isError ? (
                <StatePanel tone="danger" message={getApiErrorMessage(productsQuery.error)} />
              ) : (productsQuery.data ?? []).length === 0 ? (
                <EmptyState
                  icon={PackageSearch}
                  title="No products available"
                  description="Create products first so stock tracking has real catalog items to work with."
                  className="min-h-[220px]"
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-border/70">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead className="text-right">Quantity</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(productsQuery.data ?? []).map((product) => (
                        <TableRow key={product.id}>
                          <TableCell className="font-medium">{product.name}</TableCell>
                          <TableCell className="text-right">{product.currentStock}</TableCell>
                          <TableCell>
                            <StatusPill
                              value={
                                product.currentStock <= 0
                                  ? "cancelled"
                                  : product.currentStock <= 10
                                    ? "pending"
                                    : "confirmed"
                              }
                              label={
                                product.currentStock <= 0
                                  ? "Out of stock"
                                  : product.currentStock <= 10
                                    ? "Low"
                                    : "Healthy"
                              }
                            />
                          </TableCell>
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
              <CardTitle className="text-base">Latest transactions</CardTitle>
            </CardHeader>
            <CardContent>
              {transactionsQuery.isError ? (
                <StatePanel tone="danger" message={getApiErrorMessage(transactionsQuery.error)} />
              ) : (transactionsQuery.data?.data ?? []).length === 0 ? (
                <EmptyState
                  icon={ArrowDownToLine}
                  title="No stock movements yet"
                  description="Once the first stock transaction is recorded, the movement log appears here for traceability."
                  className="min-h-[220px]"
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-border/70">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead className="text-right">Qty</TableHead>
                        <TableHead>Created</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(transactionsQuery.data?.data ?? []).map((transaction) => (
                        <TableRow key={transaction.id}>
                          <TableCell className="font-medium">
                            {productNameById.get(transaction.productId) ?? transaction.productId}
                          </TableCell>
                          <TableCell>
                            <StatusPill
                              value={
                                transaction.type === "out"
                                  ? "cancelled"
                                  : transaction.type === "adjustment"
                                    ? "shipping"
                                    : "confirmed"
                              }
                              label={transaction.type.toUpperCase()}
                            />
                          </TableCell>
                          <TableCell className="text-right">{transaction.quantity}</TableCell>
                          <TableCell>{formatDateTime(transaction.createdAt)}</TableCell>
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
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Boxes;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-semibold tracking-tight">{value}</p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-muted/20 p-3">
            <Icon className="size-5 text-muted-foreground" />
          </div>
        </div>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

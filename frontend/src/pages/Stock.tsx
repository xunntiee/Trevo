import { type FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useApiContext } from "@/hooks/use-api-context";
import {
  createStockTransaction,
  getApiErrorMessage,
  getStockQuantities,
  listProducts,
  listStockTransactions,
} from "@/lib/api-client";

export default function StockPage() {
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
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
    enabled: Boolean(context),
  });

  const quantitiesQuery = useQuery({
    queryKey: ["stock-quantities", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return getStockQuantities(context);
    },
    enabled: Boolean(context),
  });

  const transactionsQuery = useQuery({
    queryKey: ["stock-transactions", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listStockTransactions(context);
    },
    enabled: Boolean(context),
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
          queryKey: ["stock-quantities", context?.organizationId],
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
      toast.error("Use positive quantity for IN/OUT");
      return;
    }

    createMutation.mutate({
      productId,
      type,
      quantity: quantityValue,
      notes: notes.trim() || undefined,
    });
  };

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
      <Card>
        <CardHeader>
          <CardTitle>Create Stock Transaction</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4 md:grid-cols-4" onSubmit={handleSubmit}>
            <div className="space-y-2 md:col-span-2">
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

            <div className="space-y-2">
              <Label htmlFor="stock-type">Type</Label>
              <Select value={type} onValueChange={(val) => setType(val as "in" | "out" | "adjustment")} required>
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

            <div className="space-y-2 md:col-span-4">
              <Label htmlFor="stock-notes">Notes</Label>
              <Input
                id="stock-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Optional note"
              />
            </div>

            <div className="md:col-span-4">
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Saving..." : "Create Transaction"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Current Quantities</CardTitle>
          </CardHeader>
          <CardContent>
            {quantitiesQuery.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading quantities...</p>
            ) : quantitiesQuery.isError ? (
              <p className="text-sm text-destructive">
                {getApiErrorMessage(quantitiesQuery.error)}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(productsQuery.data ?? []).map((product) => (
                    <TableRow key={product.id}>
                      <TableCell>{product.name}</TableCell>
                      <TableCell className="text-right">
                        {quantitiesQuery.data?.quantities[product.id] ?? 0}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Latest Transactions</CardTitle>
          </CardHeader>
          <CardContent>
            {transactionsQuery.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading transactions...</p>
            ) : transactionsQuery.isError ? (
              <p className="text-sm text-destructive">
                {getApiErrorMessage(transactionsQuery.error)}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(transactionsQuery.data?.data ?? []).map((transaction) => (
                    <TableRow key={transaction.id}>
                      <TableCell>
                        {productNameById.get(transaction.productId) ?? transaction.productId}
                      </TableCell>
                      <TableCell className="uppercase">{transaction.type}</TableCell>
                      <TableCell className="text-right">{transaction.quantity}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

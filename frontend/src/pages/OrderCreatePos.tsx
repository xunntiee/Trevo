import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Minus, PackageSearch, Plus, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  createOrder,
  getApiErrorMessage,
  listCustomers,
  listProductsWithFilters,
  listWorkspaceMembers,
  type Product,
} from "@/lib/api-client";
import { posOrderFormSchema } from "@/lib/form-schemas";
import { formatCurrency } from "@/lib/order-ui";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

type PosLine = {
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
};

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

function PosSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-20 rounded-2xl" />
      <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
        <Skeleton className="h-[640px] rounded-2xl" />
        <Skeleton className="h-[640px] rounded-2xl" />
      </div>
    </div>
  );
}

export default function OrderCreatePosPage() {
  const navigate = useNavigate();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canCreateOrders = can("order", "create");
  const canViewProducts = can("product", "view");
  const canViewCustomers = can("customer", "view");
  const canViewMembers = can("member", "view");
  const canUsePos = canCreateOrders && canViewProducts && canViewCustomers && canViewMembers;

  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState("guest");
  const [assignedMemberId, setAssignedMemberId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentStatus, setPaymentStatus] = useState<"pending" | "paid">("pending");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [shippingFee, setShippingFee] = useState(0);
  const [notes, setNotes] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [recipientAddress, setRecipientAddress] = useState("");
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState("");
  const [expectedDeliveryTime, setExpectedDeliveryTime] = useState("");
  const [lines, setLines] = useState<PosLine[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const productsQuery = useQuery({
    queryKey: ["pos-products", context?.organizationId, search],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listProductsWithFilters(context, { search: search.trim() || undefined });
    },
    enabled: Boolean(context && canViewProducts),
  });

  const customersQuery = useQuery({
    queryKey: ["pos-customers", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listCustomers(context, { page: 1, limit: 200 });
    },
    enabled: Boolean(context && canViewCustomers),
  });

  const membersQuery = useQuery({
    queryKey: ["pos-members", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listWorkspaceMembers(context);
    },
    enabled: Boolean(context && canViewMembers),
  });

  useEffect(() => {
    if (!context || assignedMemberId || !membersQuery.data?.length) {
      return;
    }

    const currentMember = membersQuery.data.find((member) => member.userId === context.userId);
    if (currentMember) {
      setAssignedMemberId(currentMember.memberId);
    }
  }, [assignedMemberId, context, membersQuery.data]);

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      const expectedDeliveryAt =
        expectedDeliveryDate && expectedDeliveryTime
          ? new Date(`${expectedDeliveryDate}T${expectedDeliveryTime}:00`).toISOString()
          : undefined;

      return createOrder(context, {
        customerId: customerId === "guest" ? undefined : customerId,
        assignedMemberId: assignedMemberId || undefined,
        paymentMethod,
        paymentStatus,
        discountAmount,
        shippingFee,
        notes: notes.trim() || undefined,
        recipientName: recipientName.trim() || undefined,
        recipientPhone: recipientPhone.trim() || undefined,
        recipientAddress: recipientAddress.trim() || undefined,
        expectedDeliveryAt,
        items: lines.map((line) => ({
          productId: line.productId,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
        })),
      });
    },
    onSuccess: (created) => {
      toast.success(`Created ${created.orderNumber}`);
      navigate(`/orders/${created.id}`);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const subtotal = useMemo(
    () => lines.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [lines]
  );
  const total = Math.max(0, subtotal - discountAmount + shippingFee);

  const addProduct = (product: Product) => {
    setLines((prev) => {
      const existing = prev.find((line) => line.productId === product.id);
      if (!existing) {
        return [
          ...prev,
          {
            productId: product.id,
            productName: product.name,
            unitPrice: product.salePrice,
            quantity: 1,
          },
        ];
      }

      return prev.map((line) =>
        line.productId === product.id
          ? { ...line, quantity: line.quantity + 1 }
          : line
      );
    });
  };

  const updateQty = (productId: string, nextQty: number) => {
    if (nextQty <= 0) {
      setLines((prev) => prev.filter((line) => line.productId !== productId));
      return;
    }

    setLines((prev) =>
      prev.map((line) =>
        line.productId === productId ? { ...line, quantity: nextQty } : line
      )
    );
  };

  const submitOrder = () => {
    const parsed = posOrderFormSchema.safeParse({
      customerId,
      assignedMemberId,
      paymentMethod,
      paymentStatus,
      discountAmount,
      shippingFee,
      notes,
      recipientName,
      recipientPhone,
      recipientAddress,
      expectedDeliveryDate,
      expectedDeliveryTime,
      items: lines,
    });

    if (!parsed.success) {
      setFieldErrors(getFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    createMutation.mutate();
  };

  if (
    isPending ||
    accessPending ||
    productsQuery.isLoading ||
    customersQuery.isLoading ||
    membersQuery.isLoading
  ) {
    return <PosSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Missing workspace context"
        message="Select an organization before opening the POS order flow."
        className="mt-4"
      />
    );
  }

  if (!canUsePos) {
    return (
      <StatePanel
        tone="danger"
        title="Khong du quyen tao don hang POS"
        message="POS can quyen tao don hang, xem san pham, xem khach hang va xem thanh vien."
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="POS"
        title="Create internal order"
        description="Build an order from live catalog items, assign ownership, and capture delivery plus payment context in one flow."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("/orders")}>
              Cancel
            </Button>
            <Button
              disabled={createMutation.isPending || lines.length === 0}
              onClick={submitOrder}
            >
              {createMutation.isPending ? "Creating..." : "Complete order"}
            </Button>
          </>
        }
      />

      {fieldErrors.items ? (
        <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
          {fieldErrors.items}
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader className="space-y-3">
            <CardTitle className="text-base">Chon san pham</CardTitle>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Tim theo ten/sku..."
                className="pl-9"
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {productsQuery.isError ? (
              <StatePanel tone="danger" message={getApiErrorMessage(productsQuery.error)} />
            ) : (productsQuery.data ?? []).length === 0 ? (
              <EmptyState
                icon={PackageSearch}
                title="No products matched"
                description="Adjust the search term or create more products before running the POS flow."
                className="min-h-[260px]"
              />
            ) : (
              <div className="grid gap-2 md:grid-cols-2">
                {(productsQuery.data ?? []).map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => addProduct(product)}
                    className="rounded-lg border border-border p-3 text-left transition hover:border-primary/40"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">{product.name}</p>
                        <p className="text-sm text-muted-foreground">{product.sku || "No SKU"}</p>
                      </div>
                      <span className="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">
                        Ton {product.currentStock}
                      </span>
                    </div>
                    <p className="mt-3 text-sm font-medium">{formatCurrency(product.salePrice)}</p>
                  </button>
                ))}
              </div>
            )}

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>San pham</TableHead>
                  <TableHead className="text-right">Don gia</TableHead>
                  <TableHead className="text-center">SL</TableHead>
                  <TableHead className="text-right">Thanh tien</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-20 text-center text-muted-foreground">
                      Chua co san pham nao trong don hang.
                    </TableCell>
                  </TableRow>
                ) : (
                  lines.map((line) => (
                    <TableRow key={line.productId}>
                      <TableCell className="font-medium">{line.productName}</TableCell>
                      <TableCell className="text-right">{formatCurrency(line.unitPrice)}</TableCell>
                      <TableCell>
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="size-7"
                            onClick={() => updateQty(line.productId, line.quantity - 1)}
                          >
                            <Minus className="size-3" />
                          </Button>
                          <Input
                            value={line.quantity}
                            type="number"
                            min={1}
                            className="h-7 w-14 text-center"
                            onChange={(event) => {
                              const value = Number.parseInt(event.target.value, 10);
                              updateQty(line.productId, Number.isFinite(value) ? value : 1);
                            }}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="size-7"
                            onClick={() => updateQty(line.productId, line.quantity + 1)}
                          >
                            <Plus className="size-3" />
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(line.unitPrice * line.quantity)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Khach hang & Phu trach</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Label>Khach hang</Label>
                <Select value={customerId} onValueChange={setCustomerId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="guest">Khach le (khong luu thong tin)</SelectItem>
                    {(customersQuery.data?.data ?? []).map((customer) => (
                      <SelectItem key={customer.id} value={customer.id}>
                        {customer.name} {customer.phone ? `- ${customer.phone}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Nguoi phu trach</Label>
                <Select value={assignedMemberId} onValueChange={setAssignedMemberId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Chon nguoi phu trach" />
                  </SelectTrigger>
                  <SelectContent>
                    {(membersQuery.data ?? []).map((member) => (
                      <SelectItem key={member.memberId} value={member.memberId}>
                        {member.name} ({member.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldErrors.assignedMemberId ? <p className="text-xs text-destructive">{fieldErrors.assignedMemberId}</p> : null}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Thong tin giao hang</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="recipient-name">Nguoi nhan</Label>
                <Input
                  id="recipient-name"
                  value={recipientName}
                  onChange={(event) => setRecipientName(event.target.value)}
                  placeholder="Nhap ten nguoi nhan"
                />
                {fieldErrors.recipientName ? <p className="text-xs text-destructive">{fieldErrors.recipientName}</p> : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="recipient-phone">So dien thoai</Label>
                <Input
                  id="recipient-phone"
                  value={recipientPhone}
                  onChange={(event) => setRecipientPhone(event.target.value)}
                  placeholder="Nhap so dien thoai"
                />
                {fieldErrors.recipientPhone ? <p className="text-xs text-destructive">{fieldErrors.recipientPhone}</p> : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="recipient-address">Dia chi</Label>
                <Input
                  id="recipient-address"
                  value={recipientAddress}
                  onChange={(event) => setRecipientAddress(event.target.value)}
                  placeholder="Nhap dia chi giao hang"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="delivery-date">Ngay nhan du kien</Label>
                  <Input
                    id="delivery-date"
                    type="date"
                    value={expectedDeliveryDate}
                    onChange={(event) => setExpectedDeliveryDate(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="delivery-time">Gio</Label>
                  <Input
                    id="delivery-time"
                    type="time"
                    value={expectedDeliveryTime}
                    onChange={(event) => setExpectedDeliveryTime(event.target.value)}
                  />
                </div>
              </div>
              {fieldErrors.expectedDeliveryDate ? <p className="text-xs text-destructive">{fieldErrors.expectedDeliveryDate}</p> : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Thanh toan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Label>Phuong thuc thanh toan</Label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Tien mat</SelectItem>
                    <SelectItem value="bank_transfer">Chuyen khoan</SelectItem>
                    <SelectItem value="gateway">Cong thanh toan</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Trang thai thanh toan</Label>
                <Select
                  value={paymentStatus}
                  onValueChange={(value) => setPaymentStatus(value as "pending" | "paid")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">pending</SelectItem>
                    <SelectItem value="paid">paid</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="discount">Giam gia</Label>
                <Input
                  id="discount"
                  type="number"
                  min={0}
                  value={discountAmount}
                  onChange={(event) => {
                    const value = Number.parseInt(event.target.value, 10);
                    setDiscountAmount(Number.isFinite(value) ? Math.max(0, value) : 0);
                  }}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="shipping-fee">Phi giao hang</Label>
                <Input
                  id="shipping-fee"
                  type="number"
                  min={0}
                  value={shippingFee}
                  onChange={(event) => {
                    const value = Number.parseInt(event.target.value, 10);
                    setShippingFee(Number.isFinite(value) ? Math.max(0, value) : 0);
                  }}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="order-notes">Ghi chu</Label>
                <Textarea
                  id="order-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Nhap ghi chu cho don hang"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tong ket</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <SummaryRow label="Tam tinh" value={formatCurrency(subtotal)} />
              <SummaryRow label="Giam gia" value={`- ${formatCurrency(discountAmount)}`} />
              <SummaryRow label="Phi giao hang" value={formatCurrency(shippingFee)} />
              <div className="my-2 border-t" />
              <SummaryRow label="Tong cong" value={formatCurrency(total)} strong />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SummaryRow({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className={strong ? "font-semibold" : "text-muted-foreground"}>{label}</span>
      <span className={strong ? "text-lg font-semibold" : "font-medium"}>{value}</span>
    </div>
  );
}

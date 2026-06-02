import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Minus, PackageSearch, Plus, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { PaymentLinkQrDialog } from "@/components/payment-link-qr-dialog";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  createOrder,
  getOrderDetail,
  getApiErrorMessage,
  initOrderGatewayPayment,
  listCustomers,
  listPromotions,
  listProductsWithFilters,
  listWorkspaceMembers,
  type Product,
  type Promotion,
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

type PosGatewayPaymentState = {
  orderId: string;
  orderNumber: string;
  total: number;
  paymentUrl: string | null;
};

type PromotionPreview =
  | { applicable: true; discountAmount: number; message: string | null }
  | { applicable: false; discountAmount: 0; message: string };

function resolvePromotionPreview(
  promotion: Promotion,
  subtotal: number,
  at: Date = new Date()
): PromotionPreview {
  if (!promotion.isActive) {
    return { applicable: false, discountAmount: 0, message: "Mã đang tạm ngưng." };
  }

  if (promotion.startsAt && new Date(promotion.startsAt) > at) {
    return { applicable: false, discountAmount: 0, message: "Mã chưa đến thời gian áp dụng." };
  }

  if (promotion.endsAt && new Date(promotion.endsAt) < at) {
    return { applicable: false, discountAmount: 0, message: "Mã đã hết hạn." };
  }

  if (promotion.usageLimit != null && promotion.usedCount >= promotion.usageLimit) {
    return { applicable: false, discountAmount: 0, message: "Mã đã hết lượt sử dụng." };
  }

  if (subtotal < promotion.minOrderSubtotal) {
    return {
      applicable: false,
      discountAmount: 0,
      message: `Đơn cần tối thiểu ${formatCurrency(promotion.minOrderSubtotal)} để áp dụng.`,
    };
  }

  const rawDiscount =
    promotion.discountType === "percentage"
      ? subtotal * (promotion.discountValue / 100)
      : promotion.discountValue;
  const cappedDiscount =
    promotion.maxDiscountAmount != null
      ? Math.min(rawDiscount, promotion.maxDiscountAmount)
      : rawDiscount;
  const discountAmount = Math.max(0, Math.min(Math.round(cappedDiscount), Math.round(subtotal)));

  if (!Number.isFinite(discountAmount) || discountAmount <= 0) {
    return { applicable: false, discountAmount: 0, message: "Mã không hợp lệ." };
  }

  return {
    applicable: true,
    discountAmount,
    message:
      promotion.discountType === "percentage"
        ? `Giảm ${promotion.discountValue}%`
        : `Giảm ${formatCurrency(promotion.discountValue)}`,
  };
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

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState("guest");
  const [assignedMemberId, setAssignedMemberId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentStatus, setPaymentStatus] = useState<"pending" | "paid">("pending");
  const [promotionCode, setPromotionCode] = useState("none");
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
  const [gatewayPayment, setGatewayPayment] = useState<PosGatewayPaymentState | null>(null);

  const productsQuery = useQuery({
    queryKey: ["pos-products", context?.organizationId, search],
    queryFn: async () => {
      if (!context) {
        throw new Error("Thiếu ngữ cảnh không gian làm việc");
      }
      return listProductsWithFilters(context, { search: search.trim() || undefined });
    },
    enabled: Boolean(context && canViewProducts),
  });

  const customersQuery = useQuery({
    queryKey: ["pos-customers", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Thiếu ngữ cảnh không gian làm việc");
      }
      return listCustomers(context, { page: 1, limit: 200 });
    },
    enabled: Boolean(context && canViewCustomers),
  });

  const membersQuery = useQuery({
    queryKey: ["pos-members", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Thiếu ngữ cảnh không gian làm việc");
      }
      return listWorkspaceMembers(context);
    },
    enabled: Boolean(context && canViewMembers),
  });

  const promotionsQuery = useQuery({
    queryKey: ["pos-promotions", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Thiếu ngữ cảnh không gian làm việc");
      }
      return listPromotions(context, { active: "active" });
    },
    enabled: Boolean(context && canViewProducts),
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

  useEffect(() => {
    if (paymentMethod === "gateway" && paymentStatus !== "pending") {
      setPaymentStatus("pending");
    }
  }, [paymentMethod, paymentStatus]);

  // Keyboard shortcuts for POS:
  //   F2          → focus product search
  //   Ctrl+Enter  → submit order
  //   Escape      → clear search keyword
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (e.key === "Escape" && target === searchInputRef.current) {
        e.preventDefault();
        setSearch("");
        return;
      }

      if (e.ctrlKey && e.key === "Enter" && !isTextInput) {
        e.preventDefault();
        submitOrderRef.current?.();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const submitOrderRef = useRef<(() => void) | null>(null);
  const lastGatewayPaymentStatusRef = useRef<string | null>(null);

  const resetPosDraft = () => {
    setSearch("");
    setCustomerId("guest");
    setPaymentMethod("cash");
    setPaymentStatus("pending");
    setPromotionCode("none");
    setDiscountAmount(0);
    setShippingFee(0);
    setNotes("");
    setRecipientName("");
    setRecipientPhone("");
    setRecipientAddress("");
    setExpectedDeliveryDate("");
    setExpectedDeliveryTime("");
    setLines([]);
    setFieldErrors({});
  };

  const initGatewayPaymentMutation = useMutation({
    mutationFn: async (order: { id: string; orderNumber: string; total: number }) => {
      if (!context) {
        throw new Error("Thiếu ngữ cảnh không gian làm việc");
      }

      const payment = await initOrderGatewayPayment(context, order.id);
      return { order, payment };
    },
    onSuccess: ({ order, payment }) => {
      setGatewayPayment({
        orderId: order.id,
        orderNumber: order.orderNumber,
        total: order.total,
        paymentUrl: payment.paymentUrl,
      });
      lastGatewayPaymentStatusRef.current = "pending";
      toast.success(`Đã tạo ${order.orderNumber}. Mời khách quét QR để thanh toán.`);
    },
    onError: (error, order) => {
      setGatewayPayment(null);
      toast.error(`${getApiErrorMessage(error)}. Trevo sẽ mở chi tiết đơn để xử lý tiếp.`);
      navigate(`/orders/${order.id}`);
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!context) {
        throw new Error("Thiếu ngữ cảnh không gian làm việc");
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
        promotionCode: promotionCode !== "none" ? promotionCode : undefined,
        discountAmount: promotionCode === "none" ? discountAmount : 0,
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
      const shouldLaunchGatewayQr =
        created.paymentMethod === "gateway" && created.paymentStatus === "pending";

      resetPosDraft();

      if (shouldLaunchGatewayQr) {
        setGatewayPayment({
          orderId: created.id,
          orderNumber: created.orderNumber,
          total: created.total,
          paymentUrl: null,
        });
        initGatewayPaymentMutation.mutate({
          id: created.id,
          orderNumber: created.orderNumber,
          total: created.total,
        });
        return;
      }

      toast.success(`Đã tạo ${created.orderNumber}`);
      navigate(`/orders/${created.id}`);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const gatewayPaymentStatusQuery = useQuery({
    queryKey: ["pos-gateway-payment-status", context?.organizationId, gatewayPayment?.orderId],
    queryFn: async () => {
      if (!context || !gatewayPayment?.orderId) {
        throw new Error("Thiếu ngữ cảnh thanh toán");
      }

      return getOrderDetail(context, gatewayPayment.orderId);
    },
    enabled: Boolean(context && gatewayPayment?.orderId),
    refetchInterval: (query) => {
      const nextPaymentStatus = query.state.data?.paymentStatus;
      if (!gatewayPayment?.orderId || nextPaymentStatus === "paid" || nextPaymentStatus === "failed") {
        return false;
      }

      return 3000;
    },
  });

  useEffect(() => {
    const nextStatus = gatewayPaymentStatusQuery.data?.paymentStatus ?? null;
    if (!nextStatus || nextStatus === lastGatewayPaymentStatusRef.current) {
      return;
    }

    lastGatewayPaymentStatusRef.current = nextStatus;

    if (nextStatus === "paid") {
      toast.success("Khách đã thanh toán thành công qua VNPAY.");
      return;
    }

    if (nextStatus === "failed") {
      toast.error("Giao dịch VNPAY không thành công. Có thể tạo lại QR mới nếu cần.");
    }
  }, [gatewayPaymentStatusQuery.data?.paymentStatus]);

  const subtotal = useMemo(
    () => lines.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [lines]
  );
  const selectedPromotion = useMemo(
    () =>
      promotionCode === "none"
        ? null
        : (promotionsQuery.data ?? []).find((promotion) => promotion.code === promotionCode) ?? null,
    [promotionCode, promotionsQuery.data]
  );
  const promotionPreview = useMemo(
    () => (selectedPromotion ? resolvePromotionPreview(selectedPromotion, subtotal) : null),
    [selectedPromotion, subtotal]
  );
  const effectiveManualDiscount = promotionCode === "none" ? discountAmount : 0;
  const effectivePromotionDiscount =
    promotionPreview && promotionPreview.applicable ? promotionPreview.discountAmount : 0;
  const total = Math.max(
    0,
    subtotal - effectiveManualDiscount - effectivePromotionDiscount + shippingFee
  );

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
    if (selectedPromotion && (!promotionPreview || !promotionPreview.applicable)) {
      setFieldErrors((prev) => ({
        ...prev,
        promotionCode:
          promotionPreview?.message ?? "Mã khuyến mãi hiện không thể áp dụng cho đơn này.",
      }));
      return;
    }

    const parsed = posOrderFormSchema.safeParse({
      customerId,
      assignedMemberId,
      paymentMethod,
      paymentStatus,
      promotionCode: promotionCode !== "none" ? promotionCode : "",
      discountAmount: effectiveManualDiscount,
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

  // Keep submitOrderRef pointing at the latest submitOrder for keyboard shortcut.
  submitOrderRef.current = submitOrder;

  if (
    isPending ||
    accessPending ||
    productsQuery.isLoading ||
    customersQuery.isLoading ||
    membersQuery.isLoading ||
    promotionsQuery.isLoading
  ) {
    return <PosSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Thiếu ngữ cảnh không gian làm việc"
        message="Vui lòng chọn tổ chức trước khi sử dụng POS."
        className="mt-4"
      />
    );
  }

  if (!canUsePos) {
    return (
      <StatePanel
        tone="danger"
        title="Không đủ quyền tạo đơn hàng POS"
        message="POS cần quyền tạo đơn hàng, xem sản phẩm, xem khách hàng và xem thành viên."
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="POS"
        title="Tạo đơn hàng nội bộ"
        description="Tạo đơn hàng từ danh mục sản phẩm hiện có, phân công phụ trách, và ghi nhận thông tin giao hàng cùng thanh toán."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("/orders")}>
              Huỷ
            </Button>
            <Button
              disabled={createMutation.isPending || lines.length === 0}
              onClick={submitOrder}
              title="Phím tắt: Ctrl + Enter"
            >
              {createMutation.isPending ? "Đang tạo..." : "Hoàn tất đơn hàng (Ctrl+Enter)"}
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
            <CardTitle className="text-base">Chọn sản phẩm</CardTitle>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchInputRef}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Tìm theo tên / SKU... (F2 để focus, Esc để xóa)"
                aria-label="Tìm kiếm sản phẩm"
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
                title="Không tìm thấy sản phẩm"
                description="Thử điều chỉnh từ khóa tìm kiếm hoặc tạo thêm sản phẩm trước khi sử dụng POS."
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
                        <p className="text-sm text-muted-foreground">{product.sku || "Không có SKU"}</p>
                      </div>
                      <span className="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">
                        Tồn {product.currentStock}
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
                  <TableHead>Sản phẩm</TableHead>
                  <TableHead className="text-right">Đơn giá</TableHead>
                  <TableHead className="text-center">SL</TableHead>
                  <TableHead className="text-right">Thành tiền</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-20 text-center text-muted-foreground">
                      Chưa có sản phẩm nào trong đơn hàng.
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
              <CardTitle className="text-base">Khách hàng & Phụ trách</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Label>Khách hàng</Label>
                <Select value={customerId} onValueChange={setCustomerId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="guest">Khách lẻ (không lưu thông tin)</SelectItem>
                    {(customersQuery.data?.data ?? []).map((customer) => (
                      <SelectItem key={customer.id} value={customer.id}>
                        {customer.name} {customer.phone ? `- ${customer.phone}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {paymentMethod === "gateway" ? (
                  <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                    <p className="font-medium">Gateway POS se mo QR VNPAY sau khi tao don</p>
                    <p className="mt-1">
                      Trevo se tao don noi bo truoc, sau do hien ma QR va lien ket thanh toan VNPAY de
                      khach quet ngay tai quay.
                    </p>
                    <p className="mt-1">
                      Khi callback ve thanh cong, modal QR se bao da thanh toan va cho phep xem hoac in hoa don.
                    </p>
                  </div>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label>Người phụ trách</Label>
                <Select value={assignedMemberId} onValueChange={setAssignedMemberId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Chọn người phụ trách" />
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
              <CardTitle className="text-base">Thông tin giao hàng</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="recipient-name">Người nhận</Label>
                <Input
                  id="recipient-name"
                  value={recipientName}
                  onChange={(event) => setRecipientName(event.target.value)}
                  placeholder="Nhập tên người nhận"
                />
                {fieldErrors.recipientName ? <p className="text-xs text-destructive">{fieldErrors.recipientName}</p> : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="recipient-phone">Số điện thoại</Label>
                <Input
                  id="recipient-phone"
                  value={recipientPhone}
                  onChange={(event) => setRecipientPhone(event.target.value)}
                  placeholder="Nhập số điện thoại"
                />
                {fieldErrors.recipientPhone ? <p className="text-xs text-destructive">{fieldErrors.recipientPhone}</p> : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="recipient-address">Địa chỉ</Label>
                <Input
                  id="recipient-address"
                  value={recipientAddress}
                  onChange={(event) => setRecipientAddress(event.target.value)}
                  placeholder="Nhập địa chỉ giao hàng"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="delivery-date">Ngày nhận dự kiến</Label>
                  <Input
                    id="delivery-date"
                    type="date"
                    value={expectedDeliveryDate}
                    onChange={(event) => setExpectedDeliveryDate(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="delivery-time">Giờ</Label>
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
              <CardTitle className="text-base">Thanh toán</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Label>Phương thức thanh toán</Label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Tiền mặt</SelectItem>
                    <SelectItem value="gateway">Cổng thanh toán</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Trạng thái thanh toán</Label>
                <Select
                  value={paymentStatus}
                  onValueChange={(value) => setPaymentStatus(value as "pending" | "paid")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Chờ xử lý</SelectItem>
                    <SelectItem value="paid">Đã thanh toán</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Khuyến mãi theo mã</Label>
                <Select
                  value={promotionCode}
                  onValueChange={(value) => {
                    setPromotionCode(value);
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.promotionCode;
                      delete next.discountAmount;
                      return next;
                    });
                    if (value !== "none") {
                      setDiscountAmount(0);
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Chọn mã khuyến mãi" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Không áp dụng mã</SelectItem>
                    {(promotionsQuery.data ?? []).map((promotion) => (
                      <SelectItem key={promotion.id} value={promotion.code}>
                        {promotion.code} - {promotion.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedPromotion ? (
                  <p className="text-xs text-muted-foreground">
                    {promotionPreview?.message ?? selectedPromotion.name}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Chọn một mã để Trevo tự tính giảm giá theo đơn.
                  </p>
                )}
                {fieldErrors.promotionCode ? (
                  <p className="text-xs text-destructive">{fieldErrors.promotionCode}</p>
                ) : null}
                {promotionsQuery.isError ? (
                  <p className="text-xs text-destructive">
                    {getApiErrorMessage(promotionsQuery.error)}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="discount">Giảm giá</Label>
                <Input
                  id="discount"
                  type="number"
                  min={0}
                  value={effectiveManualDiscount}
                  disabled={promotionCode !== "none"}
                  onChange={(event) => {
                    const value = Number.parseInt(event.target.value, 10);
                    setDiscountAmount(Number.isFinite(value) ? Math.max(0, value) : 0);
                  }}
                />
                {promotionCode !== "none" ? (
                  <p className="text-xs text-muted-foreground">
                    Giảm giá thủ công bị khóa khi đang áp dụng mã khuyến mãi.
                  </p>
                ) : null}
                {fieldErrors.discountAmount ? (
                  <p className="text-xs text-destructive">{fieldErrors.discountAmount}</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="shipping-fee">Phí giao hàng</Label>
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
                <Label htmlFor="order-notes">Ghi chú</Label>
                <Textarea
                  id="order-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Nhập ghi chú cho đơn hàng"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tổng kết</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <SummaryRow label="Tạm tính" value={formatCurrency(subtotal)} />
              <SummaryRow label="Giảm giá thủ công" value={`- ${formatCurrency(effectiveManualDiscount)}`} />
              <SummaryRow
                label={selectedPromotion ? `Mã ${selectedPromotion.code}` : "Khuyến mãi"}
                value={`- ${formatCurrency(effectivePromotionDiscount)}`}
              />
              <SummaryRow label="Phí giao hàng" value={formatCurrency(shippingFee)} />
              <div className="my-2 border-t" />
              <SummaryRow label="Tổng cộng" value={formatCurrency(total)} strong />
            </CardContent>
          </Card>
        </div>
      </div>
      <PaymentLinkQrDialog
        open={Boolean(gatewayPayment)}
        orderId={gatewayPayment?.orderId ?? null}
        orderNumber={gatewayPayment?.orderNumber ?? null}
        total={gatewayPayment?.total ?? 0}
        paymentUrl={gatewayPayment?.paymentUrl ?? null}
        paymentStatus={
          (gatewayPaymentStatusQuery.data?.paymentStatus as "pending" | "paid" | "failed" | "refunded" | undefined) ??
          "pending"
        }
        isPolling={gatewayPaymentStatusQuery.isFetching}
        onClose={() => setGatewayPayment(null)}
      />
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


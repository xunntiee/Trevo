import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ShoppingBag, Wallet } from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { EmptyState } from "@/components/empty-state";
import { SmartImage } from "@/components/smart-image";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { IntegerInput } from "@/components/integer-input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  createPublicOrder,
  getApiErrorMessage,
  getPublicOrderStatus,
  initPublicPayment,
  listPublicStoreProducts,
} from "@/lib/api-client";
import type { PublicPaymentInit } from "@/lib/api-client.core";
import { publicOrderFormSchema } from "@/lib/form-schemas";
import { calculateOrderTotal, formatCurrency } from "@/lib/order-ui";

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

function getPaymentButtonLabel() {
  return "Thanh toán qua SePay";
}
export default function PublicOrderPage() {
  const { orgSlug, orderId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [trackingOrderId, setTrackingOrderId] = useState(orderId ?? "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [paymentSession, setPaymentSession] = useState<PublicPaymentInit | null>(null);

  useEffect(() => {
    setTrackingOrderId(orderId ?? "");
    setPaymentSession(null);
  }, [orderId]);

  useEffect(() => {
    const parsedQuantities: Record<string, number> = {};

    // 1. Parse ?products=id1:qty1,id2:qty2
    const productsParam = searchParams.get("products");
    if (productsParam) {
      const pairs = productsParam.split(",");
      for (const pair of pairs) {
        const [id, qtyStr] = pair.split(":");
        if (id) {
          const qty = parseInt(qtyStr || "1", 10);
          if (qty > 0) {
            parsedQuantities[id] = qty;
          }
        }
      }
    }

    // 2. Parse direct query params like ?[productId]=qty
    searchParams.forEach((value, key) => {
      if (key !== "products") {
        const qty = parseInt(value || "1", 10);
        if (qty > 0) {
          parsedQuantities[key] = qty;
        }
      }
    });

    if (Object.keys(parsedQuantities).length > 0) {
      setQuantities((prev) => ({
        ...prev,
        ...parsedQuantities,
      }));
    }
  }, [searchParams]);

  const productsQuery = useQuery({
    queryKey: ["public-products", orgSlug],
    queryFn: async () => {
      if (!orgSlug) {
        throw new Error("Thiếu mã cửa hàng");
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

  const subtotal = selectedItems.reduce((sum, item) => sum + item.subtotal, 0);
  const { total } = useMemo(() => calculateOrderTotal({ subtotal }), [subtotal]);

  const createOrderMutation = useMutation({
    mutationFn: async (payload: {
      customerName: string;
      customerPhone: string;
      customerAddress: string;
      notes?: string;
      items: Array<{ productId: string; quantity: number }>;
    }) => {
      if (!orgSlug) {
        throw new Error("Thiếu mã cửa hàng");
      }
      return createPublicOrder(orgSlug, payload);
    },
    onSuccess: (created) => {
      showSuccess("Đã đặt hàng thành công");
      setPaymentSession(null);
      setTrackingOrderId(created.id);
      navigate(`/${orgSlug}/order/${created.id}`, { replace: true });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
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

  const initPaymentMutation = useMutation({
    mutationFn: async () => {
      if (!orgSlug || !trackingOrderId) {
        throw new Error("Missing payment context");
      }
      return initPublicPayment(orgSlug, trackingOrderId);
    },
    onSuccess: (paymentInit) => {
      if (!paymentInit.paymentQrUrl) {
        showError("Không tạo được mã thanh toán SePay.");
        return;
      }

      setPaymentSession(paymentInit);
      showSuccess("Đã tạo mã QR SePay. Khách có thể quét và chuyển khoản ngay.");
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const canStartPayment =
    orderStatusQuery.data?.paymentStatus === "pending" &&
    orderStatusQuery.data?.status !== "cancelled";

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
        <StatePanel
          tone="danger"
          title="Liên kết đặt hàng không hợp lệ"
          message="Đường dẫn đặt hàng thiếu mã tổ chức."
        />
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
                Đặt hàng
              </Badge>
              <div>
                <h1 className="text-3xl font-semibold tracking-tight">
                  {productsQuery.data?.organization.name ?? orgSlug}
                </h1>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                  Xem sản phẩm, đặt hàng và thanh toán công khai trực tiếp từ trang đặt
                  hàng bên ngoài.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/80 px-4 py-3 text-sm">
              <p className="text-muted-foreground">Sản phẩm</p>
              <p className="mt-1 text-2xl font-semibold">{productsQuery.data?.products.length ?? 0}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Thanh toán: SePay
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Chọn sản phẩm</CardTitle>
            <p className="text-sm text-muted-foreground">
              Chọn số lượng trực tiếp từ danh mục sản phẩm trước khi nhập thông tin người mua.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {productsQuery.isError ? (
              <StatePanel tone="danger" message={getApiErrorMessage(productsQuery.error)} />
            ) : (productsQuery.data?.products ?? []).length === 0 ? (
              <EmptyState
                icon={ShoppingBag}
                title="Chưa có sản phẩm"
                description="Cửa hàng chưa đăng sản phẩm nào. Vui lòng quay lại sau hoặc liên hệ trực tiếp với người bán."
              />
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {(productsQuery.data?.products ?? []).map((product) => (
                  <div
                    key={product.id}
                    className="rounded-2xl border border-border/70 bg-background/80 p-4 shadow-sm shadow-black/[0.02]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {product.imageUrl ? (
                          <SmartImage
                            src={product.imageUrl}
                            alt={product.name}
                            containerClassName="size-12 rounded-xl border border-border/70"
                            imgClassName="object-cover"
                          />
                        ) : null}
                        <div>
                          <p className="font-medium">{product.name}</p>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {product.categoryName ?? "Chưa phân loại"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Tối thiểu {product.minOrderQty} / bước {product.orderQtyStep}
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
                        <p>Số lượng chọn</p>
                      </div>
                      <IntegerInput
                        min={0}
                        step={product.orderQtyStep}
                        value={quantities[product.id] ?? 0}
                        onChange={(v) =>
                          setQuantities((prev) => ({
                            ...prev,
                            [product.id]: v ?? 0,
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
              <CardTitle className="text-base">Thông tin người mua</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={onSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="customer-name">Tên khách hàng</Label>
                  <Input
                    id="customer-name"
                    value={customerName}
                    onChange={(event) => setCustomerName(event.target.value)}
                    required
                  />
                  {fieldErrors.customerName ? (
                    <p className="text-xs text-destructive">{fieldErrors.customerName}</p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="customer-phone">Số điện thoại</Label>
                  <Input
                    id="customer-phone"
                    value={customerPhone}
                    onChange={(event) => setCustomerPhone(event.target.value)}
                    required
                  />
                  {fieldErrors.customerPhone ? (
                    <p className="text-xs text-destructive">{fieldErrors.customerPhone}</p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="customer-address">Địa chỉ giao hàng</Label>
                  <Textarea
                    id="customer-address"
                    value={customerAddress}
                    onChange={(event) => setCustomerAddress(event.target.value)}
                    required
                    placeholder="Nhập địa chỉ giao hàng đầy đủ"
                  />
                  {fieldErrors.customerAddress ? (
                    <p className="text-xs text-destructive">{fieldErrors.customerAddress}</p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="customer-notes">Ghi chú</Label>
                  <Textarea
                    id="customer-notes"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Ghi chú giao hàng hoặc yêu cầu đặc biệt (không bắt buộc)"
                  />
                </div>

                <div className="rounded-2xl border border-border/70 bg-muted/10 p-4">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-muted-foreground">Sản phẩm đã chọn</span>
                    <span className="font-medium">{selectedItems.length}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <span className="text-sm text-muted-foreground">Tổng tạm tính</span>
                    <span className="font-medium">{formatCurrency(subtotal)}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <span className="text-sm text-muted-foreground">VAT (10%)</span>
                    <span className="font-medium">{formatCurrency(calculateOrderTotal({ subtotal }).taxTotal)}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <span className="text-sm text-muted-foreground">Tổng cộng</span>
                    <span className="text-lg font-semibold">{formatCurrency(total)}</span>
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={createOrderMutation.isPending}>
                  {createOrderMutation.isPending ? "Đang tạo đơn..." : "Đặt hàng"}
                </Button>
                {fieldErrors.items ? <p className="text-xs text-destructive">{fieldErrors.items}</p> : null}
              </form>
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Sản phẩm đã chọn</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {selectedItems.length === 0 ? (
                <EmptyState
                  icon={Wallet}
                  title="Giỏ hàng trống"
                  description="Vui lòng chọn ít nhất một sản phẩm và số lượng trước khi đặt hàng."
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
                <CardTitle className="text-base">Theo dõi đơn hàng</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {orderStatusQuery.isLoading ? (
                  <Skeleton className="h-28 rounded-2xl" />
                ) : orderStatusQuery.isError ? (
                  <StatePanel tone="danger" message={getApiErrorMessage(orderStatusQuery.error)} />
                ) : (
                  <>
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">Mã đơn hàng</p>
                      <p className="font-semibold">{orderStatusQuery.data?.orderNumber}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <StatusPill value={orderStatusQuery.data?.status ?? "pending"} />
                      <StatusPill value={orderStatusQuery.data?.paymentStatus ?? "pending"} />
                      <StatusPill value={orderStatusQuery.data?.shippingStatus ?? "pending"} />
                    </div>
                    <div className="rounded-2xl border border-border/70 bg-muted/10 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm text-muted-foreground">Tổng cộng</span>
                        <span className="text-lg font-semibold">
                          {formatCurrency(orderStatusQuery.data?.total ?? 0)}
                        </span>
                      </div>
                    </div>

                    {canStartPayment ? (
                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => initPaymentMutation.mutate()}
                        disabled={initPaymentMutation.isPending}
                      >
                        {initPaymentMutation.isPending
                          ? "Đang khởi tạo..."
                          : getPaymentButtonLabel()}
                      </Button>
                    ) : null}
                    {paymentSession ? (
                      <div className="space-y-3 rounded-2xl border border-border/70 bg-muted/10 p-4">
                        <div className="space-y-1">
                          <p className="text-sm font-medium">QR chuyển khoản SePay</p>
                          <p className="text-xs text-muted-foreground">
                            Khách quét QR hoặc chuyển khoản đúng nội dung, Trevo sẽ tự cập nhật khi webhook báo thành công.
                          </p>
                        </div>
                        <div className="rounded-xl bg-white p-3">
                          <img
                            src={paymentSession.paymentQrUrl}
                            alt="Mã QR SePay"
                            className="mx-auto size-64 object-contain"
                          />
                        </div>
                        <div className="space-y-1 text-sm text-muted-foreground">
                          <p>Ngân hàng: {paymentSession.bankCode}</p>
                          <p>Số tài khoản: {paymentSession.bankAccount}</p>
                          {paymentSession.accountName ? (
                            <p>Chủ tài khoản: {paymentSession.accountName}</p>
                          ) : null}
                          <p>
                            Nội dung:{" "}
                            <span className="font-medium text-foreground">
                              {paymentSession.transferContent}
                            </span>
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            className="flex-1"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(paymentSession.transferContent);
                                showSuccess("Đã sao chép nội dung chuyển khoản.");
                              } catch {
                                showError("Không sao chép được nội dung chuyển khoản.");
                              }
                            }}
                          >
                            Sao chép nội dung
                          </Button>
                          <Button
                            variant="outline"
                            className="flex-1"
                            onClick={() =>
                              window.open(paymentSession.paymentUrl, "_blank", "noopener,noreferrer")
                            }
                          >
                            Mở ảnh QR
                          </Button>
                        </div>
                      </div>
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

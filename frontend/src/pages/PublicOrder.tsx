import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ShoppingBag, Wallet } from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { SmartImage } from "@/components/smart-image";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  confirmManualPublicPayment,
  createPublicOrder,
  getApiErrorMessage,
  getPublicOrderStatus,
  initPublicPaymentWithProvider,
  listPublicStoreProducts,
  type PublicPaymentInit,
} from "@/lib/api-client";
import { publicOrderFormSchema } from "@/lib/form-schemas";
import { formatCurrency } from "@/lib/order-ui";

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

function getPaymentButtonLabel(
  provider: "vnpay" | "bank_transfer",
  hasInstructions: boolean,
) {
  if (provider === "vnpay") {
    return "Thanh toán qua VNPAY";
  }
  if (provider === "bank_transfer") {
    return hasInstructions ? "Tạo lại hướng dẫn chuyển khoản" : "Xem hướng dẫn chuyển khoản";
  }
  return "Thanh toán thử";
}

export default function PublicOrderPage() {
  const { orgSlug, orderId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [trackingOrderId, setTrackingOrderId] = useState(orderId ?? "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [activePayment, setActivePayment] = useState<PublicPaymentInit | null>(null);

  useEffect(() => {
    setTrackingOrderId(orderId ?? "");
    setActivePayment(null);
  }, [orderId]);

  useEffect(() => {
    const paymentProvider = searchParams.get("paymentProvider");
    const paymentStatus = searchParams.get("paymentStatus");
    const paymentMessage = searchParams.get("paymentMessage");

    if (!paymentProvider || !paymentStatus) {
      return;
    }

    if (paymentStatus === "paid") {
      toast.success(paymentMessage ?? "Thanh toán thành công.");
    } else {
      toast.error(paymentMessage ?? "Thanh toán không thành công.");
    }

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("paymentProvider");
    nextParams.delete("paymentStatus");
    nextParams.delete("paymentMessage");
    nextParams.delete("responseCode");
    nextParams.delete("transactionStatus");
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams]);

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
        throw new Error("Thiếu mã cửa hàng");
      }
      return createPublicOrder(orgSlug, payload);
    },
    onSuccess: (created) => {
      toast.success("Đã đặt hàng thành công");
      setActivePayment(null);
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

  useEffect(() => {
    const paymentStatus = orderStatusQuery.data?.paymentStatus;
    if (
      paymentStatus === "paid" ||
      paymentStatus === "failed" ||
      paymentStatus === "refunded"
    ) {
      setActivePayment(null);
    }
  }, [orderStatusQuery.data?.paymentStatus]);

  const confirmPaymentMutation = useMutation({
    mutationFn: async (payload: {
      payment: PublicPaymentInit;
      status: "paid" | "failed";
    }) => {
      return confirmManualPublicPayment({
        paymentToken: payload.payment.paymentToken,
        providerTransactionId: payload.payment.providerTransactionId,
        provider: payload.payment.provider,
        status: payload.status,
      });
    },
    onSuccess: async (_result, variables) => {
      toast.success(
        variables.status === "paid"
          ? "Đã xác nhận thanh toán"
          : "Đã đánh dấu thanh toán thất bại",
      );
      await orderStatusQuery.refetch();
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const initPaymentMutation = useMutation({
    mutationFn: async () => {
      if (!orgSlug || !trackingOrderId) {
        throw new Error("Missing payment context");
      }
      return initPublicPaymentWithProvider(
        orgSlug,
        trackingOrderId,
        productsQuery.data?.organization.paymentProvider,
      );
    },
    onSuccess: (paymentInit) => {
      setActivePayment(paymentInit);

      if (paymentInit.provider === "vnpay" && paymentInit.paymentAction === "redirect_url") {
        if (!paymentInit.paymentUrl) {
          toast.error("Khong tao duoc lien ket thanh toan VNPAY.");
          return;
        }
        window.location.assign(paymentInit.paymentUrl);
        return;
      }

      toast.success("Đã tạo hướng dẫn chuyển khoản cho đơn hàng");
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const paymentProvider = productsQuery.data?.organization.paymentProvider ?? "bank_transfer";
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
                Thanh toán: {paymentProvider === "bank_transfer" ? "Chuyển khoản" : "VNPAY"}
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
                        disabled={initPaymentMutation.isPending || confirmPaymentMutation.isPending}
                      >
                        {initPaymentMutation.isPending
                          ? "Đang khởi tạo..."
                          : confirmPaymentMutation.isPending
                            ? "Đang xác nhận..."
                            : getPaymentButtonLabel(
                                paymentProvider,
                                Boolean(
                                  activePayment?.provider === "bank_transfer" &&
                                    activePayment.bankTransferInstructions,
                                ),
                              )}
                      </Button>
                    ) : null}

                    {activePayment?.provider === "bank_transfer" &&
                    activePayment.bankTransferInstructions ? (
                      <div className="space-y-3 rounded-2xl border border-border/70 bg-muted/10 p-4">
                        <div>
                          <p className="text-sm font-medium">Hướng dẫn chuyển khoản</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Đây là luồng xác nhận thủ công cho chuyển khoản ngân hàng. Sau khi khách
                            chuyển tiền, dùng nút bên dưới để cập nhật trạng thái đơn.
                          </p>
                        </div>
                        <div className="grid gap-3 text-sm md:grid-cols-2">
                          <div>
                            <p className="text-muted-foreground">Ngân hàng</p>
                            <p className="font-medium">
                              {activePayment.bankTransferInstructions.bankName}
                            </p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Số tài khoản</p>
                            <p className="font-medium">
                              {activePayment.bankTransferInstructions.accountNumber}
                            </p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Chủ tài khoản</p>
                            <p className="font-medium">
                              {activePayment.bankTransferInstructions.accountHolder}
                            </p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Nội dung chuyển khoản</p>
                            <p className="font-medium">
                              {activePayment.bankTransferInstructions.transferContent}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <Button
                            className="flex-1"
                            onClick={() =>
                              confirmPaymentMutation.mutate({
                                payment: activePayment,
                                status: "paid",
                              })
                            }
                            disabled={confirmPaymentMutation.isPending}
                          >
                            {confirmPaymentMutation.isPending
                              ? "Đang xác nhận..."
                              : "Xác nhận đã chuyển khoản"}
                          </Button>
                          <Button
                            variant="outline"
                            className="flex-1"
                            onClick={() =>
                              confirmPaymentMutation.mutate({
                                payment: activePayment,
                                status: "failed",
                              })
                            }
                            disabled={confirmPaymentMutation.isPending}
                          >
                            Đánh dấu thất bại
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

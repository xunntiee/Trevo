import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { PaymentLinkQrDialog } from "@/components/payment-link-qr-dialog";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { Button } from "@/components/ui/button";
import { useApiContext } from "@/hooks/use-api-context";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  createOrder,
  getApiErrorMessage,
  getOrderDetail,
  initOrderGatewayPayment,
  listCustomers,
  listProductsWithFilters,
  listPromotions,
  listWorkspaceMembers,
  type Product,
  type Promotion,
} from "@/lib/api-client";
import { posOrderFormSchema } from "@/lib/form-schemas";
import { calculateOrderTotal } from "@/lib/order-ui";
import { PosCustomerAssignmentCard } from "./components/pos-customer-assignment-card";
import { PosDeliveryCard } from "./components/pos-delivery-card";
import { PosPaymentCard } from "./components/pos-payment-card";
import { PosProductsCard } from "./components/pos-products-card";
import { PosSkeleton } from "./components/pos-skeleton";
import { PosSummaryCard } from "./components/pos-summary-card";
import { usePosKeyboardShortcuts } from "./hooks/use-pos-keyboard-shortcuts";
import type {
  PosGatewayPaymentState,
  PosGatewayPaymentStatus,
  PosLine,
  PosPaymentStatus,
} from "./types";
import { getFieldErrors, resolvePromotionPreview } from "./utils";

export function OrderCreatePosFeaturePage() {
  const navigate = useNavigate();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canCreateOrders = can("order", "create");
  const canViewProducts = can("product", "view");
  const canViewCustomers = can("customer", "view");
  const canViewMembers = can("member", "view");
  const canUsePos = canCreateOrders && canViewProducts && canViewCustomers && canViewMembers;

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const lastGatewayPaymentStatusRef = useRef<string | null>(null);

  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState("guest");
  const [assignedMemberId, setAssignedMemberId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentStatus, setPaymentStatus] = useState<PosPaymentStatus>("pending");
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

  // Dirty = có sản phẩm trong giỏ HOẶC đã nhập thông tin khách giao hàng.
  // gatewayPayment set khi đơn đã tạo + chờ thanh toán → không cảnh báo nữa.
  const isPosFormDirty =
    !gatewayPayment &&
    (lines.length > 0 ||
      recipientName.trim().length > 0 ||
      recipientPhone.trim().length > 0 ||
      recipientAddress.trim().length > 0 ||
      notes.trim().length > 0);
  useUnsavedChangesWarning(isPosFormDirty);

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
        paymentQrUrl: payment.paymentQrUrl,
        transferContent: payment.transferContent,
        bankCode: payment.bankCode,
        bankAccount: payment.bankAccount,
        accountName: payment.accountName,
      });
      lastGatewayPaymentStatusRef.current = "pending";
      showSuccess(`Đã tạo ${order.orderNumber}. Mời khách quét QR SePay để thanh toán.`);
    },
    onError: (error, order) => {
      setGatewayPayment(null);
      showError(`${getApiErrorMessage(error)}. Trevo sẽ mở chi tiết đơn để xử lý tiếp.`);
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
          paymentQrUrl: null,
          transferContent: null,
          bankCode: null,
          bankAccount: null,
          accountName: null,
        });
        initGatewayPaymentMutation.mutate({
          id: created.id,
          orderNumber: created.orderNumber,
          total: created.total,
        });
        return;
      }

      showSuccess(`Đã tạo ${created.orderNumber}`);
      navigate(`/orders/${created.id}`);
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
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
      showSuccess("Khách đã thanh toán thành công qua SePay.");
      return;
    }

    if (nextStatus === "failed") {
      showError("Giao dịch SePay không thành công. Có thể tạo lại QR mới nếu cần.");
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
  const { taxTotal, total } = useMemo(
    () =>
      calculateOrderTotal({
        subtotal,
        discountAmount: effectiveManualDiscount + effectivePromotionDiscount,
        shippingFee,
      }),
    [effectiveManualDiscount, effectivePromotionDiscount, shippingFee, subtotal]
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
        line.productId === product.id ? { ...line, quantity: line.quantity + 1 } : line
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

  const handlePromotionCodeChange = (value: string) => {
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
  };

  const submitOrder = () => {
    // Guard 0 items — keyboard shortcut Ctrl+Enter có thể bypass button disabled.
    if (lines.length === 0) {
      showError("Đơn hàng cần ít nhất 1 sản phẩm.");
      return;
    }

    if (createMutation.isPending) {
      return; // Chống double-submit khi mutation đang chạy.
    }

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

  usePosKeyboardShortcuts({
    searchInputRef,
    onClearSearch: () => setSearch(""),
    onSubmit: submitOrder,
  });

  // Chỉ block toàn trang khi dữ liệu sản phẩm (quan trọng nhất) chưa sẵn sàng.
  // Customers, members, promotions được render riêng với skeleton cục bộ để tăng tốc độ hiển thị ban đầu.
  if (isPending || accessPending || productsQuery.isLoading) {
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
      <PageBreadcrumb
        items={[
          { label: "Đơn hàng", to: "/orders" },
          { label: "Tạo mới (POS)" },
        ]}
      />
      <PageHeader
        eyebrow="Bán hàng"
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
        <PosProductsCard
          search={search}
          onSearchChange={setSearch}
          searchInputRef={searchInputRef}
          products={productsQuery.data ?? []}
          productsErrorMessage={
            productsQuery.isError ? getApiErrorMessage(productsQuery.error) : null
          }
          lines={lines}
          onAddProduct={addProduct}
          onUpdateQty={updateQty}
        />

        <div className="space-y-4">
          <PosCustomerAssignmentCard
            customerId={customerId}
            onCustomerChange={setCustomerId}
            customers={customersQuery.data?.data ?? []}
            customersLoading={customersQuery.isLoading}
            paymentMethod={paymentMethod}
            assignedMemberId={assignedMemberId}
            onAssignedMemberChange={setAssignedMemberId}
            members={membersQuery.data ?? []}
            membersLoading={membersQuery.isLoading}
            fieldErrors={fieldErrors}
          />

          <PosDeliveryCard
            recipientName={recipientName}
            onRecipientNameChange={setRecipientName}
            recipientPhone={recipientPhone}
            onRecipientPhoneChange={setRecipientPhone}
            recipientAddress={recipientAddress}
            onRecipientAddressChange={setRecipientAddress}
            expectedDeliveryDate={expectedDeliveryDate}
            onExpectedDeliveryDateChange={setExpectedDeliveryDate}
            expectedDeliveryTime={expectedDeliveryTime}
            onExpectedDeliveryTimeChange={setExpectedDeliveryTime}
            fieldErrors={fieldErrors}
          />

          <PosPaymentCard
            paymentMethod={paymentMethod}
            onPaymentMethodChange={setPaymentMethod}
            paymentStatus={paymentStatus}
            onPaymentStatusChange={setPaymentStatus}
            promotionCode={promotionCode}
            onPromotionCodeChange={handlePromotionCodeChange}
            promotions={promotionsQuery.data ?? []}
            promotionsLoading={promotionsQuery.isLoading}
            selectedPromotion={selectedPromotion as Promotion | null}
            promotionPreview={promotionPreview}
            effectiveManualDiscount={effectiveManualDiscount}
            onDiscountAmountChange={setDiscountAmount}
            shippingFee={shippingFee}
            onShippingFeeChange={setShippingFee}
            notes={notes}
            onNotesChange={setNotes}
            fieldErrors={fieldErrors}
            promotionsError={promotionsQuery.isError ? promotionsQuery.error : undefined}
          />

          <PosSummaryCard
            subtotal={subtotal}
            effectiveManualDiscount={effectiveManualDiscount}
            selectedPromotion={selectedPromotion as Promotion | null}
            effectivePromotionDiscount={effectivePromotionDiscount}
            taxTotal={taxTotal}
            shippingFee={shippingFee}
            total={total}
          />
        </div>
      </div>

      <PaymentLinkQrDialog
        open={Boolean(gatewayPayment)}
        orderId={gatewayPayment?.orderId ?? null}
        orderNumber={gatewayPayment?.orderNumber ?? null}
        total={gatewayPayment?.total ?? 0}
        paymentUrl={gatewayPayment?.paymentUrl ?? null}
        paymentQrUrl={gatewayPayment?.paymentQrUrl ?? null}
        transferContent={gatewayPayment?.transferContent ?? null}
        bankCode={gatewayPayment?.bankCode ?? null}
        bankAccount={gatewayPayment?.bankAccount ?? null}
        accountName={gatewayPayment?.accountName ?? null}
        paymentStatus={
          (gatewayPaymentStatusQuery.data?.paymentStatus as PosGatewayPaymentStatus | undefined) ??
          "pending"
        }
        isPolling={gatewayPaymentStatusQuery.isFetching}
        onClose={() => setGatewayPayment(null)}
      />
    </div>
  );
}

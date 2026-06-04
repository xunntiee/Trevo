type PromotionDiscountType = "percentage" | "fixed";

export type PromotionLike = {
  code: string;
  name: string;
  discountType: PromotionDiscountType;
  discountValue: number;
  minOrderSubtotal: number;
  maxDiscountAmount: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  usageLimit: number | null;
  usedCount: number;
  isActive: boolean;
};

export type PromotionResolution =
  | {
      ok: true;
      discountAmount: number;
      reason: null;
    }
  | {
      ok: false;
      discountAmount: 0;
      reason:
        | "inactive"
        | "not_started"
        | "expired"
        | "usage_limit_reached"
        | "subtotal_too_low"
        | "invalid_discount";
    };

export function normalizePromotionCode(code: string) {
  return code.trim().toUpperCase();
}

export function resolvePromotionDiscount(
  promotion: PromotionLike,
  subtotal: number,
  at: Date = new Date()
): PromotionResolution {
  // Safety net: caller pass `at` từ quá khứ quá xa (>1 giờ) — gần như chắc chắn
  // là bug (vd truyền `order.createdAt` thay vì `new Date()`). Reject để tránh
  // bypass expired window. Production callers KHÔNG nên truyền `at` — chỉ test
  // mới dùng để tua giờ.
  const now = new Date();
  if (at.getTime() < now.getTime() - 60 * 60 * 1000) {
    return { ok: false, discountAmount: 0, reason: "invalid_discount" };
  }

  if (!promotion.isActive) {
    return { ok: false, discountAmount: 0, reason: "inactive" };
  }

  if (promotion.startsAt && promotion.startsAt > at) {
    return { ok: false, discountAmount: 0, reason: "not_started" };
  }

  if (promotion.endsAt && promotion.endsAt < at) {
    return { ok: false, discountAmount: 0, reason: "expired" };
  }

  if (
    promotion.usageLimit !== null &&
    promotion.usageLimit !== undefined &&
    promotion.usedCount >= promotion.usageLimit
  ) {
    return { ok: false, discountAmount: 0, reason: "usage_limit_reached" };
  }

  if (subtotal < promotion.minOrderSubtotal) {
    return { ok: false, discountAmount: 0, reason: "subtotal_too_low" };
  }

  let rawDiscount = 0;
  if (promotion.discountType === "percentage") {
    rawDiscount = subtotal * (promotion.discountValue / 100);
  } else if (promotion.discountType === "fixed") {
    rawDiscount = promotion.discountValue;
  } else {
    return { ok: false, discountAmount: 0, reason: "invalid_discount" };
  }

  if (!Number.isFinite(rawDiscount) || rawDiscount <= 0) {
    return { ok: false, discountAmount: 0, reason: "invalid_discount" };
  }

  const cappedDiscount =
    promotion.maxDiscountAmount != null
      ? Math.min(rawDiscount, promotion.maxDiscountAmount)
      : rawDiscount;
  const discountAmount = Math.max(0, Math.min(Math.round(cappedDiscount), Math.round(subtotal)));

  if (discountAmount <= 0) {
    return { ok: false, discountAmount: 0, reason: "invalid_discount" };
  }

  return {
    ok: true,
    discountAmount,
    reason: null,
  };
}

export function explainPromotionFailure(reason: Exclude<PromotionResolution, { ok: true }>["reason"]) {
  switch (reason) {
    case "inactive":
      return "Mã khuyến mãi đang tạm ngưng.";
    case "not_started":
      return "Mã khuyến mãi chưa đến thời gian áp dụng.";
    case "expired":
      return "Mã khuyến mãi đã hết hạn.";
    case "usage_limit_reached":
      return "Mã khuyến mãi đã hết lượt sử dụng.";
    case "subtotal_too_low":
      return "Đơn hàng chưa đạt giá trị tối thiểu để áp dụng khuyến mãi.";
    default:
      return "Mã khuyến mãi không hợp lệ.";
  }
}

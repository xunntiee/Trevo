import { formatCurrency } from "@/lib/order-ui";
import type { PosPromotion, PromotionPreview } from "./types";

export function resolvePromotionPreview(
  promotion: PosPromotion,
  subtotal: number,
  at: Date = new Date()
): PromotionPreview {
  if (!promotion.isActive) {
    return { applicable: false, discountAmount: 0, message: "Mã đang tạm ngưng." };
  }

  if (promotion.startsAt && new Date(promotion.startsAt) > at) {
    return {
      applicable: false,
      discountAmount: 0,
      message: "Mã chưa đến thời gian áp dụng.",
    };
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

export function getFieldErrors(error: {
  issues: Array<{ path: PropertyKey[]; message: string }>;
}) {
  const nextErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !nextErrors[key]) {
      nextErrors[key] = issue.message;
    }
  }
  return nextErrors;
}

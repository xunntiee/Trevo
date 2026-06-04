import { and, eq } from "drizzle-orm";
import { db } from "../../db";
import { member } from "../../db/schema";
import { HttpError } from "../../lib/http-error";

export type OrderStatus =
  | "draft"
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type ShippingStatus =
  | "pending"
  | "shipping"
  | "completed"
  | "cancelled"
  | "returned";

export const orderStatusTransitions: Record<OrderStatus, OrderStatus[]> = {
  draft: ["pending", "cancelled"],
  pending: ["confirmed", "cancelled", "completed"],
  confirmed: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export const shippingStatusTransitions: Record<ShippingStatus, ShippingStatus[]> = {
  pending: ["shipping", "cancelled"],
  shipping: ["completed", "cancelled", "returned"],
  completed: [],
  cancelled: [],
  returned: [],
};

// Payment status transitions. `refunded` là terminal — không thể chuyển sang
// trạng thái khác (kể cả refunded lần 2). Chặn double-refund tạo double expense.
export const paymentStatusTransitions: Record<PaymentStatus, PaymentStatus[]> = {
  pending: ["paid", "failed"],
  paid: ["refunded"],
  failed: ["pending", "paid"], // retry payment
  refunded: [], // terminal
};

export function canTransition<T extends string>(
  from: T,
  to: T,
  transitions: Record<T, T[]>
) {
  if (from === to) {
    return true;
  }
  return transitions[from]?.includes(to) ?? false;
}

export function shouldCountPromotionUsage(input: {
  promotionCode?: string | null;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
}) {
  return Boolean(
    input.promotionCode &&
      input.status !== "cancelled" &&
      input.paymentStatus !== "refunded"
  );
}

export function generateOrderNumber(now = new Date()) {
  const stamp = now.toISOString().replace(/\D/g, "").slice(0, 14);
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `OD-${stamp}-${suffix}`;
}

export async function resolveAssignedMemberId(
  organizationId: string,
  assignedMemberId: string | undefined,
  fallbackMemberId: string
) {
  if (!assignedMemberId) {
    return fallbackMemberId;
  }

  const targetMember = await db.query.member.findFirst({
    where: and(
      eq(member.id, assignedMemberId),
      eq(member.organizationId, organizationId)
    ),
    columns: { id: true },
  });

  if (!targetMember) {
    throw new HttpError(400, "Assigned member does not exist in this organization");
  }

  return targetMember.id;
}

export function buildOrderStockTransactions(
  items: Array<{ productId: string; quantity: number }>,
  input: {
    organizationId: string;
    userId?: string;
    orderId: string;
    orderNumber: string;
    type: "in" | "out";
    notes: string;
    createdAt: Date;
  }
) {
  return items.map((item) => ({
    organizationId: input.organizationId,
    userId: input.userId,
    productId: item.productId,
    type: input.type,
    quantity: item.quantity,
    referenceType: "order",
    referenceId: input.orderId,
    notes: input.notes,
    createdAt: input.createdAt,
  }));
}

import type { OrderRecord } from "@/lib/api-client";
import { formatDateTime, parseDeliveryInfo } from "@/lib/order-ui";

export const statusOptions = ["all", "draft", "pending", "confirmed", "completed", "cancelled"] as const;
export const paymentOptions = ["all", "pending", "paid", "failed", "refunded"] as const;
export const shippingOptions = ["all", "pending", "shipping", "completed", "cancelled", "returned"] as const;

export function getFilterParam<T extends readonly string[]>(
  options: T,
  value: string | null,
  fallback: T[number],
) {
  if (!value) {
    return fallback;
  }

  return options.includes(value as T[number]) ? (value as T[number]) : fallback;
}

export function getPositiveIntParam(value: string | null, fallback: number) {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getOrderCustomerLabel(order: OrderRecord) {
  if (order.customer?.name) {
    return order.customer.name;
  }

  const deliveryInfo = parseDeliveryInfo(order.deliveryInfo);
  return deliveryInfo?.customerName || deliveryInfo?.recipientName || "Khách lẻ";
}

export function getExpectedDeliveryLabel(order: OrderRecord) {
  const expectedDeliveryAt = parseDeliveryInfo(order.deliveryInfo)?.expectedDeliveryAt;
  if (!expectedDeliveryAt) {
    return "-";
  }

  return formatDateTime(expectedDeliveryAt);
}

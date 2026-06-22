export function formatCurrency(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
}

export const DEFAULT_VAT_RATE = 0.1;

export function calculateVatTotal(taxableAmount: number, rate = DEFAULT_VAT_RATE) {
  if (!Number.isFinite(taxableAmount) || taxableAmount <= 0) {
    return 0;
  }

  return Math.round(taxableAmount * rate);
}

export function calculateOrderTotal(input: {
  subtotal: number;
  discountAmount?: number;
  shippingFee?: number;
  vatRate?: number;
}) {
  const subtotal = Number.isFinite(input.subtotal) ? Math.max(0, input.subtotal) : 0;
  const discountAmount = Number.isFinite(input.discountAmount ?? 0)
    ? Math.max(0, input.discountAmount ?? 0)
    : 0;
  const shippingFee = Number.isFinite(input.shippingFee ?? 0) ? Math.max(0, input.shippingFee ?? 0) : 0;
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxTotal = calculateVatTotal(taxableAmount, input.vatRate);
  const total = taxableAmount + taxTotal + shippingFee;

  return {
    taxableAmount,
    taxTotal,
    total,
  };
}

const VN_TIMEZONE = "Asia/Ho_Chi_Minh";

/**
 * Format đầy đủ ngày giờ theo locale Việt Nam — luôn dd/MM/yyyy HH:mm.
 * Dùng cho mọi nơi hiển thị thời gian đầy đủ (table, detail page, audit log).
 */
export function formatDateTime(value: string | Date) {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: VN_TIMEZONE,
  }).format(value instanceof Date ? value : new Date(value));
}

/**
 * Format chỉ ngày — dd/MM/yyyy. Dùng cho dashboard chart label, ngày trên
 * invoice, ngày phát sinh PO/expense...
 */
export function formatDateOnly(value: string | Date) {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: VN_TIMEZONE,
  }).format(value instanceof Date ? value : new Date(value));
}

/**
 * Convert Date → "yyyy-MM-dd" cho HTML <input type="date">.
 * (HTML input chỉ chấp nhận ISO format này, không phụ thuộc locale.)
 */
export function formatDateInputValue(value: string | Date | null | undefined) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  // Lấy phần date theo VN tz để không bị lệch ngày khi user nhập 23:00.
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: VN_TIMEZONE,
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? "";
  const m = parts.find((p) => p.type === "month")?.value ?? "";
  const d = parts.find((p) => p.type === "day")?.value ?? "";
  return `${y}-${m}-${d}`;
}

export function statusBadgeClass(status: string) {
  if (status === "paid" || status === "completed" || status === "confirmed") {
    return "border-emerald-500/40 bg-emerald-500/5 text-emerald-600";
  }
  if (status === "partial") {
    return "border-blue-500/40 bg-blue-500/5 text-blue-600";
  }
  if (status === "overdue") {
    return "border-orange-500/40 bg-orange-500/5 text-orange-600";
  }
  if (status === "cancelled" || status === "failed" || status === "returned") {
    return "border-red-500/40 bg-red-500/5 text-red-600";
  }
  if (status === "shipping") {
    return "border-blue-500/40 bg-blue-500/5 text-blue-600";
  }
  return "border-amber-500/40 bg-amber-500/5 text-amber-600";
}

export type DeliveryInfo = {
  source?: string | null;
  recipientName?: string | null;
  recipientPhone?: string | null;
  recipientAddress?: string | null;
  expectedDeliveryAt?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  customerAddress?: string | null;
};

// The backend stores delivery_info as jsonb, so the API returns a parsed object.
// We still tolerate string payloads for older clients/cached responses.
export function parseDeliveryInfo(value: unknown): DeliveryInfo | null {
  if (value == null) {
    return null;
  }

  if (typeof value === "string") {
    if (!value) return null;
    try {
      return JSON.parse(value) as DeliveryInfo;
    } catch {
      return null;
    }
  }

  if (typeof value === "object") {
    return value as DeliveryInfo;
  }

  return null;
}

export function getCustomerLabel(input: {
  customer?: { name?: string | null } | null;
  deliveryInfo: unknown;
}) {
  if (input.customer?.name) {
    return input.customer.name;
  }

  const deliveryInfo = parseDeliveryInfo(input.deliveryInfo);
  return deliveryInfo?.customerName || deliveryInfo?.recipientName || "Khách lẻ";
}

// Audit log before_data/after_data are jsonb — API returns parsed objects.
// String fallback kept for compatibility.
export function parseAuditPayload(value: unknown): Record<string, unknown> | null {
  if (value == null) {
    return null;
  }

  if (typeof value === "string") {
    if (!value) return null;
    try {
      return JSON.parse(value) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  if (typeof value === "object") {
    return value as Record<string, unknown>;
  }

  return null;
}

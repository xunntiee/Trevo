export function formatCurrency(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function statusBadgeClass(status: string) {
  if (status === "paid" || status === "completed" || status === "confirmed") {
    return "border-emerald-500/40 bg-emerald-500/5 text-emerald-600";
  }
  if (status === "cancelled" || status === "failed" || status === "returned") {
    return "border-red-500/40 bg-red-500/5 text-red-600";
  }
  if (status === "shipping") {
    return "border-blue-500/40 bg-blue-500/5 text-blue-600";
  }
  return "border-amber-500/40 bg-amber-500/5 text-amber-600";
}

export function parseDeliveryInfo(value: string | null) {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as {
      source?: string | null;
      recipientName?: string | null;
      recipientPhone?: string | null;
      recipientAddress?: string | null;
      expectedDeliveryAt?: string | null;
      customerName?: string | null;
      customerPhone?: string | null;
      customerAddress?: string | null;
    };
  } catch {
    return null;
  }
}

export function getCustomerLabel(input: {
  customer?: { name?: string | null } | null;
  deliveryInfo: string | null;
}) {
  if (input.customer?.name) {
    return input.customer.name;
  }

  const deliveryInfo = parseDeliveryInfo(input.deliveryInfo);
  return deliveryInfo?.customerName || deliveryInfo?.recipientName || "Khach le";
}

export function parseAuditPayload(value: string | null) {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return null;
  }
}

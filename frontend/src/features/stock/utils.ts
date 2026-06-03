import type { Product, StockTransaction } from "@/lib/api-client";

export function getInventoryLabel(product: Product) {
  if (product.currentStock <= 0) {
    return { value: "cancelled" as const, label: "Hết hàng" };
  }
  if (product.currentStock <= (product.lowStockThreshold ?? 10)) {
    return { value: "pending" as const, label: "Tồn thấp" };
  }
  return { value: "confirmed" as const, label: "Đủ hàng" };
}

export function getStockTransactionLabel(type: StockTransaction["type"]) {
  if (type === "in") {
    return { value: "confirmed" as const, label: "Nhập kho" };
  }
  if (type === "out") {
    return { value: "cancelled" as const, label: "Xuất kho" };
  }
  return { value: "shipping" as const, label: "Điều chỉnh" };
}

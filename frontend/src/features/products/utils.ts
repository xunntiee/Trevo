import type { Category } from "@/lib/api-client";

export type CategoryNode = Category & { children: CategoryNode[] };

export function buildCategoryTree(categories: Category[]) {
  const nodeMap = new Map<string, CategoryNode>();
  const roots: CategoryNode[] = [];

  for (const category of categories) {
    nodeMap.set(category.id, { ...category, children: [] });
  }

  for (const category of categories) {
    const node = nodeMap.get(category.id);
    if (!node) {
      continue;
    }

    if (category.parentCategoryId && nodeMap.has(category.parentCategoryId)) {
      nodeMap.get(category.parentCategoryId)?.children.push(node);
      continue;
    }

    roots.push(node);
  }

  return roots;
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
}

export function getStockStatus(quantity: number) {
  if (quantity <= 0) {
    return {
      label: "Out of stock",
      className: "border-red-500/30 bg-red-500/5 text-red-600",
    };
  }

  if (quantity <= 5) {
    return {
      label: "Low stock",
      className: "border-amber-500/30 bg-amber-500/5 text-amber-600",
    };
  }

  return {
    label: "In stock",
    className: "border-emerald-500/30 bg-emerald-500/5 text-emerald-600",
  };
}


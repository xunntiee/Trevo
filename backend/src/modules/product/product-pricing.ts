type PriceableProduct = {
  salePrice: number;
  currentSellingPrice: number;
  promoPrice: number | null;
  promoStartAt: Date | null;
  promoEndAt: Date | null;
  minOrderQty: number;
  maxOrderQty: number | null;
  orderQtyStep: number;
};

function hasActivePromo(product: PriceableProduct, at: Date) {
  if (product.promoPrice === null) {
    return false;
  }

  if (product.promoStartAt && product.promoStartAt > at) {
    return false;
  }

  if (product.promoEndAt && product.promoEndAt < at) {
    return false;
  }

  return true;
}

export function resolveEffectiveSellingPrice(product: PriceableProduct, at = new Date()) {
  if (hasActivePromo(product, at)) {
    return product.promoPrice ?? product.currentSellingPrice ?? product.salePrice;
  }

  if (product.currentSellingPrice > 0) {
    return product.currentSellingPrice;
  }

  return product.salePrice;
}

export function resolvePriceSource(product: PriceableProduct, at = new Date()) {
  if (hasActivePromo(product, at)) {
    return "promo_price";
  }

  if (product.currentSellingPrice > 0 && product.currentSellingPrice !== product.salePrice) {
    return "current_selling_price";
  }

  return "sale_price";
}

export function getQuantityRuleError(product: PriceableProduct, quantity: number) {
  if (quantity < product.minOrderQty) {
    return `Minimum order quantity is ${product.minOrderQty}`;
  }

  if (product.maxOrderQty !== null && quantity > product.maxOrderQty) {
    return `Maximum order quantity is ${product.maxOrderQty}`;
  }

  const step = Math.max(product.orderQtyStep, 1);
  const base = product.minOrderQty;
  if ((quantity - base) % step !== 0) {
    return `Quantity must follow the configured step of ${step} starting from ${base}`;
  }

  return null;
}

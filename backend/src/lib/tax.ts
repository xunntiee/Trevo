export const DEFAULT_VAT_RATE = 0.1;

export function calculateVatTotal(taxableAmount: number, rate = DEFAULT_VAT_RATE) {
  if (!Number.isFinite(taxableAmount) || taxableAmount <= 0) {
    return 0;
  }

  return Math.round(taxableAmount * rate);
}

export function calculateOrderTotals(input: {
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

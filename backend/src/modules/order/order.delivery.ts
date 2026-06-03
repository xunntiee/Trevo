type InternalDeliveryInfoInput = {
  recipientName?: string;
  recipientPhone?: string;
  recipientAddress?: string;
  expectedDeliveryAt?: string;
};

export function buildInternalDeliveryInfo(input: InternalDeliveryInfoInput) {
  const recipientName = input.recipientName?.trim();
  const recipientPhone = input.recipientPhone?.trim();
  const recipientAddress = input.recipientAddress?.trim();
  const expectedDeliveryAt = input.expectedDeliveryAt?.trim();

  if (!recipientName && !recipientPhone && !recipientAddress && !expectedDeliveryAt) {
    return null;
  }

  return {
    source: "internal_pos",
    recipientName: recipientName || null,
    recipientPhone: recipientPhone || null,
    recipientAddress: recipientAddress || null,
    expectedDeliveryAt: expectedDeliveryAt || null,
  };
}

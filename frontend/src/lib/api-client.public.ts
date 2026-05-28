import type {
  ApiEnvelope,
  PublicOrderCreated,
  PublicOrderStatus,
  PublicPaymentInit,
  PublicStoreProducts,
} from "@/lib/api-client.core";
import { publicApi } from "@/lib/api-client.core";

export async function listPublicStoreProducts(orgSlug: string) {
  const response = await publicApi.get<ApiEnvelope<PublicStoreProducts>>(
    `/${orgSlug}/products`,
  );
  return response.data.data;
}

export async function createPublicOrder(
  orgSlug: string,
  payload: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    notes?: string;
    items: Array<{ productId: string; quantity: number }>;
  },
) {
  const response = await publicApi.post<ApiEnvelope<PublicOrderCreated>>(
    `/${orgSlug}/orders`,
    payload,
  );
  return response.data.data;
}

export async function getPublicOrderStatus(orgSlug: string, orderId: string) {
  const response = await publicApi.get<ApiEnvelope<PublicOrderStatus>>(
    `/${orgSlug}/orders/${orderId}/status`,
  );
  return response.data.data;
}

export async function initPublicPayment(orgSlug: string, orderId: string) {
  const response = await publicApi.post<ApiEnvelope<PublicPaymentInit>>(
    `/${orgSlug}/orders/${orderId}/payment/init`,
    {},
  );
  return response.data.data;
}

export async function mockPublicPaymentCallback(payload: {
  paymentToken: string;
  providerTransactionId: string;
  status: "paid" | "failed";
}) {
  const response = await publicApi.post<ApiEnvelope<PublicOrderStatus>>(
    "/payments/mock-callback",
    payload,
  );
  return response.data.data;
}

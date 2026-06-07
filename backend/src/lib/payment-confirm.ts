import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { orders, paymentTransactions } from "../db/schema";
import { HttpError } from "./http-error";
import {
  confirmPublicPaymentByProviderTransactionService,
  confirmPublicPaymentByTokenService,
} from "../modules/public-order/public-order.payment.service";
import {
  confirmInternalOrderPaymentByProviderTransactionService,
  confirmInternalOrderPaymentByTokenService,
} from "../modules/order/order.payment.service";

type PaymentCallbackStatus = "paid" | "failed";
type PublicPaymentProvider = "sepay";

export async function confirmKnownPaymentByTokenService(input: {
  paymentToken: string;
  status: PaymentCallbackStatus;
  providerTransactionId: string;
  provider?: PublicPaymentProvider;
  callbackPayload?: unknown;
}) {
  const paymentTx = await db.query.paymentTransactions.findFirst({
    where: and(
      eq(paymentTransactions.paymentToken, input.paymentToken),
      eq(paymentTransactions.providerTransactionId, input.providerTransactionId)
    ),
    columns: {
      organizationId: true,
      orderId: true,
    },
  });

  if (!paymentTx) {
    throw new HttpError(404, "Payment transaction not found");
  }

  const order = await db.query.orders.findFirst({
    where: and(
      eq(orders.id, paymentTx.orderId),
      eq(orders.organizationId, paymentTx.organizationId)
    ),
    columns: {
      isPublicOrder: true,
    },
  });

  if (!order) {
    throw new HttpError(404, "Order not found for payment callback");
  }

  if (order.isPublicOrder) {
    return confirmPublicPaymentByTokenService(
      input.paymentToken,
      input.status,
      input.providerTransactionId,
      input.provider,
      input.callbackPayload
    );
  }

  return confirmInternalOrderPaymentByTokenService(
    input.paymentToken,
    input.status,
    input.providerTransactionId,
    input.callbackPayload
  );
}

export async function confirmKnownPaymentByProviderTransactionService(input: {
  providerTransactionId: string;
  status: PaymentCallbackStatus;
  provider?: PublicPaymentProvider;
  callbackPayload?: unknown;
  expectedOrganizationId?: string;
}) {
  const provider = input.provider ?? "sepay";
  const paymentFilters = [
    eq(paymentTransactions.providerTransactionId, input.providerTransactionId),
    eq(paymentTransactions.provider, provider),
  ];

  if (input.expectedOrganizationId) {
    paymentFilters.push(eq(paymentTransactions.organizationId, input.expectedOrganizationId));
  }

  const paymentTx = await db.query.paymentTransactions.findFirst({
    where: and(...paymentFilters),
    columns: {
      organizationId: true,
      orderId: true,
    },
  });

  if (!paymentTx) {
    throw new HttpError(404, "Payment transaction not found");
  }

  const order = await db.query.orders.findFirst({
    where: and(
      eq(orders.id, paymentTx.orderId),
      eq(orders.organizationId, paymentTx.organizationId)
    ),
    columns: {
      isPublicOrder: true,
    },
  });

  if (!order) {
    throw new HttpError(404, "Order not found for payment callback");
  }

  if (order.isPublicOrder) {
    return confirmPublicPaymentByProviderTransactionService({
      provider,
      providerTransactionId: input.providerTransactionId,
      status: input.status,
      callbackPayload: input.callbackPayload,
    });
  }

  return confirmInternalOrderPaymentByProviderTransactionService({
    providerTransactionId: input.providerTransactionId,
    status: input.status,
    callbackPayload: input.callbackPayload,
  });
}

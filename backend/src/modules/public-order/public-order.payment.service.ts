import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../../db";
import { orders, organization, paymentTransactions } from "../../db/schema";
import { env } from "../../config/env";
import { HttpError } from "../../lib/http-error";
import { safeRefreshOrderDailyMetrics } from "../../lib/order-daily-metrics";
import {
  recordPaymentEventTx,
  type PaymentEventType,
} from "../../lib/payment-events";
import {
  consumeReservationsTx,
  listReservationsForOrder,
  releaseReservationsTx,
} from "../../lib/stock-reservation";
import { createStockTransactionsTx } from "../stock/stock.shared";
import { enqueueProcessPaymentEventJob } from "../../jobs/client";
import { buildPaymentToken, verifyPaymentToken } from "../../lib/payment-token";
import {
  type OrganizationMetadata,
  type PublicPaymentProvider,
} from "../../lib/organization-metadata";
import {
  buildSepayQrImageUrl,
  generateProviderTransactionId,
  getSepayConfig,
} from "../../lib/payment-providers/sepay";
import {
  failPendingPublicPaymentTransactionsTx,
  getOrganizationBySlug,
  listPendingPublicPaymentTransactionsTx,
  lockPublicOrderTx,
  PAYMENT_TOKEN_TTL_MS,
  restorePublicOrderStockIfNeededTx,
  SEPAY_PAYMENT_PROVIDER,
} from "./public-order.shared";

type PaymentCallbackStatus = "paid" | "failed";

type PublicPaymentInitResponse = {
  orderId: string;
  orderNumber: string;
  total: number;
  paymentStatus: string;
  provider: PublicPaymentProvider;
  paymentAction: "qr_code";
  paymentToken: string;
  providerTransactionId: string;
  expiresInSeconds: number;
  paymentUrl: string;
  paymentQrUrl: string;
  transferContent: string;
  bankCode: string;
  bankAccount: string;
  accountName: string | null;
};

function getPaymentSecret() {
  return env.PUBLIC_PAYMENT_SECRET;
}

function resolvePublicPaymentProvider(preferredProvider?: PublicPaymentProvider) {
  return preferredProvider ?? SEPAY_PAYMENT_PROVIDER;
}

function buildPublicPaymentInitResponse(input: {
  orderId: string;
  orderNumber: string;
  total: number;
  paymentStatus: string;
  paymentToken: string;
  providerTransactionId: string;
  provider: PublicPaymentProvider;
  paymentUrl: string;
  paymentQrUrl: string;
  transferContent: string;
  organizationMetadata?: OrganizationMetadata | unknown;
}): PublicPaymentInitResponse {
  if (!input.paymentUrl) {
    throw new HttpError(500, "Không tạo được mã thanh toán SePay.");
  }

  const sepayConfig = getSepayConfig({
    organizationMetadata: input.organizationMetadata,
  });

  return {
    orderId: input.orderId,
    orderNumber: input.orderNumber,
    total: input.total,
    paymentStatus: input.paymentStatus,
    provider: input.provider,
    paymentAction: "qr_code",
    paymentToken: input.paymentToken,
    providerTransactionId: input.providerTransactionId,
    expiresInSeconds: Math.floor(PAYMENT_TOKEN_TTL_MS / 1000),
    paymentUrl: input.paymentUrl,
    paymentQrUrl: input.paymentQrUrl,
    transferContent: input.transferContent,
    bankCode: sepayConfig.bankCode,
    bankAccount: sepayConfig.bankAccount,
    accountName: sepayConfig.accountName ?? null,
  };
}

export async function initPublicPaymentService(
  orgSlug: string,
  orderId: string,
  preferredProvider?: PublicPaymentProvider,
  _clientIp?: string
) {
  const org = await getOrganizationBySlug(orgSlug);
  const paymentProvider = resolvePublicPaymentProvider(preferredProvider);

  return db.transaction(async (tx) => {
    const lockedOrder = await lockPublicOrderTx(tx, {
      organizationId: org.id,
      orderId,
      requirePendingLifecycle: true,
    });

    if (!lockedOrder) {
      const existingOrder = await tx.query.orders.findFirst({
        where: and(
          eq(orders.id, orderId),
          eq(orders.organizationId, org.id),
          eq(orders.isPublicOrder, true)
        ),
        columns: {
          id: true,
          status: true,
          paymentStatus: true,
          shippingStatus: true,
        },
      });

      if (!existingOrder) {
        throw new HttpError(404, "Public order not found");
      }

      if (existingOrder.paymentStatus !== "pending") {
        throw new HttpError(
          409,
          "Payment can only be initialized for pending public orders"
        );
      }

      throw new HttpError(409, "Cancelled public orders cannot accept payment");
    }

    const now = new Date();
    const pendingPaymentRows = await listPendingPublicPaymentTransactionsTx(
      tx,
      lockedOrder.organizationId,
      lockedOrder.id
    );
    const activePendingTx = pendingPaymentRows.find(
      (row) =>
        row.provider === paymentProvider &&
        now.getTime() - new Date(row.initiatedAt).getTime() < PAYMENT_TOKEN_TTL_MS
    );

    if (activePendingTx?.paymentToken) {
      const transferContent = activePendingTx.providerTransactionId;
      const paymentQrUrl = buildSepayQrImageUrl({
        amount: lockedOrder.total,
        transferContent,
        organizationMetadata: org.metadata,
      });
      const paymentUrl = paymentQrUrl;

      return buildPublicPaymentInitResponse({
        orderId: lockedOrder.id,
        orderNumber: lockedOrder.orderNumber,
        total: lockedOrder.total,
        paymentStatus: lockedOrder.paymentStatus,
        provider: paymentProvider,
        paymentToken: activePendingTx.paymentToken,
        providerTransactionId: activePendingTx.providerTransactionId,
        paymentUrl,
        paymentQrUrl,
        transferContent,
        organizationMetadata: org.metadata,
      });
    }

    if (pendingPaymentRows.length > 0) {
      await failPendingPublicPaymentTransactionsTx(tx, {
        organizationId: lockedOrder.organizationId,
        orderId: lockedOrder.id,
        now,
        reason: "replaced_by_new_init",
        expectedPendingCount: pendingPaymentRows.length,
      });
    }

    const providerTransactionId = generateProviderTransactionId();
    const paymentToken = buildPaymentToken(
      {
        organizationId: lockedOrder.organizationId,
        orderId: lockedOrder.id,
        provider: paymentProvider,
        providerTransactionId,
        exp: now.getTime() + PAYMENT_TOKEN_TTL_MS,
      },
      getPaymentSecret()
    );
    const transferContent = providerTransactionId;
    const paymentQrUrl = buildSepayQrImageUrl({
      amount: lockedOrder.total,
      transferContent,
      organizationMetadata: org.metadata,
    });
    const paymentUrl = paymentQrUrl;

    await tx.insert(paymentTransactions).values({
      id: randomUUID(),
      organizationId: lockedOrder.organizationId,
      orderId: lockedOrder.id,
      provider: paymentProvider,
      providerTransactionId,
      paymentToken,
      amount: lockedOrder.total,
      currency: "VND",
      status: "pending",
      requestPayload: {
        orderId: lockedOrder.id,
        orderNumber: lockedOrder.orderNumber,
        provider: paymentProvider,
        providerTransactionId,
        expiresInSeconds: Math.floor(PAYMENT_TOKEN_TTL_MS / 1000),
        paymentUrl,
        paymentQrUrl,
        transferContent,
      },
      callbackPayload: null,
      initiatedAt: now,
      completedAt: null,
      failedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    return buildPublicPaymentInitResponse({
      orderId: lockedOrder.id,
      orderNumber: lockedOrder.orderNumber,
      total: lockedOrder.total,
      paymentStatus: lockedOrder.paymentStatus,
      provider: paymentProvider,
      paymentToken,
      providerTransactionId,
      paymentUrl,
      paymentQrUrl,
      transferContent,
      organizationMetadata: org.metadata,
    });
  });
}

async function getPublicPaymentTransactionByProviderTransactionId(
  provider: PublicPaymentProvider,
  providerTransactionId: string
) {
  return db.query.paymentTransactions.findFirst({
    where: and(
      eq(paymentTransactions.provider, provider),
      eq(paymentTransactions.providerTransactionId, providerTransactionId)
    ),
    columns: {
      id: true,
      organizationId: true,
      orderId: true,
      provider: true,
      providerTransactionId: true,
      paymentToken: true,
      amount: true,
      status: true,
      currency: true,
    },
  });
}

export async function confirmPublicPaymentByTokenService(
  paymentToken: string,
  status: PaymentCallbackStatus,
  providerTransactionId: string,
  provider?: PublicPaymentProvider,
  callbackPayload?: unknown
) {
  const payload = verifyPaymentToken(paymentToken, getPaymentSecret());

  if (providerTransactionId !== payload.providerTransactionId) {
    throw new HttpError(400, "Payment transaction mismatch");
  }

  if (provider && provider !== payload.provider) {
    throw new HttpError(400, "Payment provider mismatch");
  }

  const targetPaymentStatus = status === "paid" ? "paid" : "failed";
  const now = new Date();
  let pendingEventId: string | null = null;

  const updated = await db.transaction(async (tx) => {
    const lockedOrder = await lockPublicOrderTx(tx, {
      organizationId: payload.organizationId,
      orderId: payload.orderId,
    });

    if (!lockedOrder) {
      throw new HttpError(404, "Public order not found for payment callback");
    }

    const getCurrentOrderStatus = async () => {
      const order = await tx.query.orders.findFirst({
        where: and(
          eq(orders.id, payload.orderId),
          eq(orders.organizationId, payload.organizationId),
          eq(orders.isPublicOrder, true)
        ),
        columns: {
          id: true,
          orderNumber: true,
          total: true,
          status: true,
          paymentStatus: true,
          shippingStatus: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      if (!order) {
        throw new HttpError(404, "Public order not found for payment callback");
      }

      return order;
    };

    const existingPaymentTx = await tx.query.paymentTransactions.findFirst({
      where: and(
        eq(paymentTransactions.orderId, payload.orderId),
        eq(paymentTransactions.organizationId, payload.organizationId),
        eq(paymentTransactions.provider, payload.provider),
        eq(paymentTransactions.providerTransactionId, payload.providerTransactionId)
      ),
      columns: {
        id: true,
        status: true,
      },
    });

    if (!existingPaymentTx) {
      throw new HttpError(404, "Payment transaction not found");
    }

    if (existingPaymentTx.status !== "pending") {
      if (existingPaymentTx.status === targetPaymentStatus) {
        return getCurrentOrderStatus();
      }

      throw new HttpError(409, "Payment transaction has already been finalized");
    }

    const [updatedPaymentTx] = await tx
      .update(paymentTransactions)
      .set({
        status: targetPaymentStatus,
        callbackPayload:
          callbackPayload ?? {
            paymentToken,
            provider: payload.provider,
            providerTransactionId,
            status,
          },
        completedAt: status === "paid" ? now : null,
        failedAt: status === "failed" ? now : null,
        updatedAt: now,
      })
      .where(
        and(
          eq(paymentTransactions.id, existingPaymentTx.id),
          eq(paymentTransactions.status, "pending")
        )
      )
      .returning({
        id: paymentTransactions.id,
      });

    if (!updatedPaymentTx) {
      const latestPaymentTx = await tx.query.paymentTransactions.findFirst({
        where: eq(paymentTransactions.id, existingPaymentTx.id),
        columns: {
          status: true,
        },
      });

      if (!latestPaymentTx) {
        throw new HttpError(404, "Payment transaction not found");
      }

      if (latestPaymentTx.status === targetPaymentStatus) {
        return getCurrentOrderStatus();
      }

      throw new HttpError(409, "Payment transaction has already been finalized");
    }

    const nextStatus =
      status === "paid"
        ? ["draft", "pending"].includes(lockedOrder.status)
          ? "confirmed"
          : lockedOrder.status
        : lockedOrder.paymentStatus === "paid"
          ? lockedOrder.status
          : "cancelled";
    const nextShippingStatus =
      status === "failed" &&
      lockedOrder.paymentStatus !== "paid" &&
      lockedOrder.shippingStatus === "pending"
        ? "cancelled"
        : lockedOrder.shippingStatus;

    const [updatedOrder] = await tx
      .update(orders)
      .set({
        status: nextStatus,
        paymentStatus:
          lockedOrder.paymentStatus === "paid" && status === "failed"
            ? lockedOrder.paymentStatus
            : targetPaymentStatus,
        paymentMethod:
          status === "paid"
            ? "gateway"
            : lockedOrder.paymentStatus === "paid"
              ? lockedOrder.paymentMethod
              : "public",
        shippingStatus: nextShippingStatus,
        updatedAt: now,
      })
      .where(
        and(
          eq(orders.id, payload.orderId),
          eq(orders.organizationId, payload.organizationId),
          eq(orders.isPublicOrder, true)
        )
      )
      .returning({
        id: orders.id,
        orderNumber: orders.orderNumber,
        total: orders.total,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        shippingStatus: orders.shippingStatus,
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
      });

    if (status === "failed" && lockedOrder.paymentStatus !== "paid") {
      // Reservation chưa từng trừ stock thật → chỉ release, không cần stock-in ngược.
      // Vẫn gọi restore... cho compat với đơn cũ (trước migration reservation)
      // — sẽ no-op nếu không có stock-out tx.
      await releaseReservationsTx(tx, {
        organizationId: payload.organizationId,
        orderId: payload.orderId,
      });
      await restorePublicOrderStockIfNeededTx(tx, {
        organizationId: payload.organizationId,
        orderId: payload.orderId,
        orderNumber: lockedOrder.orderNumber,
        now,
        notes: `Payment failed for public order ${lockedOrder.orderNumber}`,
      });
    }

    if (targetPaymentStatus === "paid") {
      // Consume reservations → tạo stock-out thật. Idempotent: chỉ consume row
      // chưa consumed; nếu đã consumed do retry callback, không double-count.
      const reservations = await listReservationsForOrder(tx, {
        organizationId: payload.organizationId,
        orderId: payload.orderId,
      });
      const toConsume = reservations.filter(
        (r) => r.consumedAt === null && r.releasedAt === null
      );

      if (toConsume.length > 0) {
        await consumeReservationsTx(tx, {
          organizationId: payload.organizationId,
          orderId: payload.orderId,
        });

        await createStockTransactionsTx(
          tx,
          toConsume.map((r) => ({
            organizationId: payload.organizationId,
            productId: r.productId,
            type: "out" as const,
            quantity: r.quantity,
            referenceType: "order",
            referenceId: payload.orderId,
            notes: `Xuất kho cho public order ${lockedOrder.orderNumber} (sau khi thanh toán)`,
            createdAt: now,
          }))
        );
      }
    }

    // Outbox: income (và refund nếu sau này có) chạy ở worker với retry, không
    // làm vỡ payment status nếu side effect fail.
    const eventType: PaymentEventType =
      targetPaymentStatus === "paid" ? "payment.paid" : "payment.failed";
    pendingEventId = await recordPaymentEventTx(tx, {
      eventType,
      payload: {
        organizationId: payload.organizationId,
        orderId: payload.orderId,
        orderNumber: lockedOrder.orderNumber,
        customerId: null, // public order không có customer registered
        paymentTransactionId: existingPaymentTx.id,
        provider: payload.provider,
        providerTransactionId,
        amount: lockedOrder.total,
      },
    });

    return updatedOrder;
  });

  if (pendingEventId) {
    try {
      await enqueueProcessPaymentEventJob(pendingEventId);
    } catch {
      // Swallow; event đã commit, worker pickup khi queue back online.
    }
  }

  if (!updated) {
    throw new HttpError(404, "Public order not found for payment callback");
  }

  await safeRefreshOrderDailyMetrics({
    organizationId: payload.organizationId,
    date: updated.createdAt,
  });

  return updated;
}

async function getPublicPaymentRedirectContext(
  providerTransactionId: string,
  provider: PublicPaymentProvider
) {
  const paymentTx = await getPublicPaymentTransactionByProviderTransactionId(
    provider,
    providerTransactionId
  );
  if (!paymentTx) {
    return null;
  }

  const [org, order] = await Promise.all([
    db.query.organization.findFirst({
      where: eq(organization.id, paymentTx.organizationId),
      columns: {
        slug: true,
      },
    }),
    db.query.orders.findFirst({
      where: and(
        eq(orders.id, paymentTx.orderId),
        eq(orders.organizationId, paymentTx.organizationId),
        eq(orders.isPublicOrder, true)
      ),
      columns: {
        id: true,
        paymentStatus: true,
      },
    }),
  ]);

  if (!org?.slug || !order) {
    return null;
  }

  return {
    paymentTx,
    orgSlug: org.slug,
    orderId: order.id,
    paymentStatus: order.paymentStatus,
  };
}

export async function confirmPublicPaymentByProviderTransactionService(input: {
  provider: PublicPaymentProvider;
  providerTransactionId: string;
  status: PaymentCallbackStatus;
  callbackPayload?: unknown;
}) {
  const paymentTx = await getPublicPaymentTransactionByProviderTransactionId(
    input.provider,
    input.providerTransactionId
  );

  if (!paymentTx) {
    throw new HttpError(404, "Payment transaction not found");
  }

  if (!paymentTx.paymentToken) {
    throw new HttpError(400, "Payment transaction is missing payment token");
  }

  return confirmPublicPaymentByTokenService(
    paymentTx.paymentToken,
    input.status,
    input.providerTransactionId,
    input.provider,
    input.callbackPayload
  );
}
export {
  getPublicPaymentRedirectContext,
  getPublicPaymentTransactionByProviderTransactionId,
};

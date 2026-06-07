import { randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { env } from "../../config/env";
import { db } from "../../db";
import { orders, organization, paymentTransactions } from "../../db/schema";
import { assertOwnScope, resolveAccess } from "../../lib/access-control";
import { HttpError } from "../../lib/http-error";
import { safeRefreshOrderDailyMetrics } from "../../lib/order-daily-metrics";
import {
  recordPaymentEventTx,
  type PaymentEventType,
} from "../../lib/payment-events";
import { enqueueProcessPaymentEventJob } from "../../jobs/client";
import { buildPaymentToken, verifyPaymentToken } from "../../lib/payment-token";
import { type OrganizationMetadata } from "../../lib/organization-metadata";
import {
  buildSepayQrImageUrl,
  generateProviderTransactionId,
  getSepayConfig,
} from "../../lib/payment-providers/sepay";

type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
type PaymentCallbackStatus = "paid" | "failed";

type InitOrderGatewayPaymentInput = {
  organizationId: string;
  userId?: string;
  orderId: string;
  clientIp?: string;
};

type GatewayPaymentInitResponse = {
  orderId: string;
  orderNumber: string;
  total: number;
  paymentStatus: string;
  provider: "sepay";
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

type PaymentRedirectContext = {
  orderId: string;
  orderNumber: string;
  paymentStatus: PaymentStatus;
};

const INTERNAL_PAYMENT_PROVIDER = "sepay" as const;
const INTERNAL_ORDER_PAYMENT_TIMEOUT_MINUTES = env.PUBLIC_ORDER_TIMEOUT_MINUTES;
const INTERNAL_ORDER_PAYMENT_TTL_MS =
  INTERNAL_ORDER_PAYMENT_TIMEOUT_MINUTES * 60 * 1000;

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function getPaymentSecret() {
  return env.PUBLIC_PAYMENT_SECRET;
}

export function buildInternalOrderFrontendUrl(input: {
  orderId: string;
  paymentStatus: string;
  responseCode?: string;
  transactionStatus?: string;
  message?: string;
}) {
  const url = new URL(
    `${env.FRONTEND_BASE_URL.replace(/\/$/, "")}/orders/${input.orderId}`
  );
  url.searchParams.set("paymentStatus", input.paymentStatus);
  url.searchParams.set("paymentProvider", INTERNAL_PAYMENT_PROVIDER);
  if (input.responseCode) {
    url.searchParams.set("responseCode", input.responseCode);
  }
  if (input.transactionStatus) {
    url.searchParams.set("transactionStatus", input.transactionStatus);
  }
  if (input.message) {
    url.searchParams.set("paymentMessage", input.message);
  }
  return url.toString();
}

function buildGatewayPaymentInitResponse(input: {
  orderId: string;
  orderNumber: string;
  total: number;
  paymentStatus: string;
  paymentToken: string;
  providerTransactionId: string;
  paymentUrl: string;
  paymentQrUrl: string;
  transferContent: string;
  organizationMetadata?: OrganizationMetadata | unknown;
}): GatewayPaymentInitResponse {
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
    provider: INTERNAL_PAYMENT_PROVIDER,
    paymentAction: "qr_code",
    paymentToken: input.paymentToken,
    providerTransactionId: input.providerTransactionId,
    expiresInSeconds: Math.floor(INTERNAL_ORDER_PAYMENT_TTL_MS / 1000),
    paymentUrl: input.paymentUrl,
    paymentQrUrl: input.paymentQrUrl,
    transferContent: input.transferContent,
    bankCode: sepayConfig.bankCode,
    bankAccount: sepayConfig.bankAccount,
    accountName: sepayConfig.accountName ?? null,
  };
}

async function lockInternalOrderTx(
  tx: DbTransaction,
  input: {
    organizationId: string;
    orderId: string;
  }
) {
  const [lockedOrder] = await tx
    .update(orders)
    .set({
      updatedAt: sql`${orders.updatedAt}`,
    })
    .where(
      and(
        eq(orders.id, input.orderId),
        eq(orders.organizationId, input.organizationId),
        eq(orders.isPublicOrder, false)
      )
    )
    .returning({
      id: orders.id,
      organizationId: orders.organizationId,
      customerId: orders.customerId,
      orderNumber: orders.orderNumber,
      total: orders.total,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      paymentMethod: orders.paymentMethod,
      shippingStatus: orders.shippingStatus,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
    });

  return lockedOrder ?? null;
}

async function failPendingInternalPaymentTransactionsTx(
  tx: DbTransaction,
  input: {
    organizationId: string;
    orderId: string;
    now: Date;
    reason: "replaced_by_new_init";
  }
) {
  const callbackPayload = {
    source: input.reason,
    provider: "system_cleanup",
    status: "failed",
    handledAt: input.now.toISOString(),
  };

  return tx
    .update(paymentTransactions)
    .set({
      status: "failed",
      callbackPayload,
      failedAt: input.now,
      updatedAt: input.now,
    })
    .where(
      and(
        eq(paymentTransactions.organizationId, input.organizationId),
        eq(paymentTransactions.orderId, input.orderId),
        eq(paymentTransactions.status, "pending")
      )
    )
    .returning({
      id: paymentTransactions.id,
    });
}

export async function initOrderGatewayPaymentService(
  input: InitOrderGatewayPaymentInput
) {
  const access = await resolveAccess(
    input.organizationId,
    input.userId,
    "order",
    "update"
  );
  const existing = await db.query.orders.findFirst({
    where: and(
      eq(orders.id, input.orderId),
      eq(orders.organizationId, input.organizationId)
    ),
    columns: {
      id: true,
      organizationId: true,
      customerId: true,
      orderNumber: true,
      total: true,
      status: true,
      paymentStatus: true,
      paymentMethod: true,
      shippingStatus: true,
      isPublicOrder: true,
      createdBy: true,
      assignedTo: true,
    },
  });

  if (!existing) {
    throw new HttpError(404, "Order not found");
  }

  if (existing.isPublicOrder) {
    throw new HttpError(400, "Use public payment flow for public orders");
  }

  assertOwnScope(
    access.scope,
    { createdBy: existing.createdBy, assignedTo: existing.assignedTo },
    { userId: access.userId, memberId: access.memberId },
    "orders"
  );

  if (existing.status === "cancelled") {
    throw new HttpError(400, "Cancelled orders cannot be paid");
  }

  if (existing.paymentStatus === "paid") {
    throw new HttpError(400, "Order has already been paid");
  }

  const organizationRecord = await db.query.organization.findFirst({
    where: eq(organization.id, input.organizationId),
    columns: {
      id: true,
      metadata: true,
    },
  });

  if (!organizationRecord) {
    throw new HttpError(404, "Organization not found");
  }

  const now = new Date();

  return db.transaction(async (tx) => {
    const lockedOrder = await lockInternalOrderTx(tx, {
      organizationId: input.organizationId,
      orderId: input.orderId,
    });

    if (!lockedOrder) {
      throw new HttpError(404, "Order not found");
    }

    const pendingPaymentTx = await tx.query.paymentTransactions.findFirst({
      where: and(
        eq(paymentTransactions.organizationId, input.organizationId),
        eq(paymentTransactions.orderId, input.orderId),
        eq(paymentTransactions.status, "pending")
      ),
      orderBy: [desc(paymentTransactions.initiatedAt)],
    });

    // Dedup window 5s: chống double-click button khi user nhấn rapid 2 lần.
    // Trả lại payment URL của tx vừa init thay vì replace. Tránh tạo 2 tx liên
    // tiếp với 1 callback giả mạo vào tx đã bị fail.
    if (pendingPaymentTx && pendingPaymentTx.paymentToken) {
      const ageMs = now.getTime() - new Date(pendingPaymentTx.initiatedAt).getTime();
      if (ageMs < 5_000) {
        const existingPayload = pendingPaymentTx.requestPayload as
          | { paymentUrl?: string; paymentQrUrl?: string; transferContent?: string }
          | null;
        if (existingPayload?.paymentUrl) {
          return buildGatewayPaymentInitResponse({
            orderId: lockedOrder.id,
            orderNumber: lockedOrder.orderNumber,
            total: lockedOrder.total,
            paymentStatus: "pending",
            paymentToken: pendingPaymentTx.paymentToken,
            providerTransactionId: pendingPaymentTx.providerTransactionId,
            paymentUrl: existingPayload.paymentUrl,
            paymentQrUrl: existingPayload.paymentQrUrl ?? existingPayload.paymentUrl,
            transferContent:
              existingPayload.transferContent ?? pendingPaymentTx.providerTransactionId,
            organizationMetadata: organizationRecord.metadata,
          });
        }
      }

      await failPendingInternalPaymentTransactionsTx(tx, {
        organizationId: input.organizationId,
        orderId: input.orderId,
        now,
        reason: "replaced_by_new_init",
      });
    }

    const providerTransactionId = generateProviderTransactionId();
    const paymentToken = buildPaymentToken(
      {
        organizationId: input.organizationId,
        orderId: input.orderId,
        provider: INTERNAL_PAYMENT_PROVIDER,
        providerTransactionId,
        exp: now.getTime() + INTERNAL_ORDER_PAYMENT_TTL_MS,
      },
      getPaymentSecret()
    );
    const transferContent = providerTransactionId;
    const paymentQrUrl = buildSepayQrImageUrl({
      amount: lockedOrder.total,
      transferContent,
      organizationMetadata: organizationRecord.metadata,
    });
    const paymentUrl = paymentQrUrl;

    await tx.insert(paymentTransactions).values({
      id: randomUUID(),
      organizationId: input.organizationId,
      orderId: input.orderId,
      provider: INTERNAL_PAYMENT_PROVIDER,
      providerTransactionId,
      paymentToken,
      amount: lockedOrder.total,
      currency: "VND",
      status: "pending",
      requestPayload: {
        source: "internal_gateway_init",
        paymentUrl,
        paymentQrUrl,
        transferContent,
      },
      initiatedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    await tx
      .update(orders)
      .set({
        paymentMethod: "gateway",
        paymentStatus: "pending",
        updatedAt: now,
      })
      .where(
        and(
          eq(orders.id, input.orderId),
          eq(orders.organizationId, input.organizationId)
        )
      );

    return buildGatewayPaymentInitResponse({
      orderId: lockedOrder.id,
      orderNumber: lockedOrder.orderNumber,
      total: lockedOrder.total,
      paymentStatus: "pending",
      paymentToken,
      providerTransactionId,
      paymentUrl,
      paymentQrUrl,
      transferContent,
      organizationMetadata: organizationRecord.metadata,
    });
  });
}

export async function getInternalOrderPaymentRedirectContext(
  providerTransactionId: string
): Promise<PaymentRedirectContext | null> {
  const paymentTx = await db.query.paymentTransactions.findFirst({
    where: and(
      eq(paymentTransactions.provider, INTERNAL_PAYMENT_PROVIDER),
      eq(paymentTransactions.providerTransactionId, providerTransactionId)
    ),
    columns: {
      orderId: true,
      organizationId: true,
    },
  });

  if (!paymentTx) {
    return null;
  }

  const order = await db.query.orders.findFirst({
    where: and(
      eq(orders.id, paymentTx.orderId),
      eq(orders.organizationId, paymentTx.organizationId),
      eq(orders.isPublicOrder, false)
    ),
    columns: {
      id: true,
      orderNumber: true,
      paymentStatus: true,
    },
  });

  if (!order) {
    return null;
  }

  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    paymentStatus: order.paymentStatus as PaymentStatus,
  };
}

export async function confirmInternalOrderPaymentByTokenService(
  paymentToken: string,
  status: PaymentCallbackStatus,
  providerTransactionId: string,
  callbackPayload?: unknown
) {
  const payload = verifyPaymentToken(paymentToken, getPaymentSecret());

  if (payload.provider !== INTERNAL_PAYMENT_PROVIDER) {
    throw new HttpError(400, "Payment provider mismatch");
  }

  if (providerTransactionId !== payload.providerTransactionId) {
    throw new HttpError(400, "Payment transaction mismatch");
  }

  const targetPaymentStatus = status === "paid" ? "paid" : "failed";
  const now = new Date();
  let pendingEventId: string | null = null;

  const updated = await db.transaction(async (tx) => {
    const lockedOrder = await lockInternalOrderTx(tx, {
      organizationId: payload.organizationId,
      orderId: payload.orderId,
    });

    if (!lockedOrder) {
      throw new HttpError(404, "Order not found for payment callback");
    }

    const getCurrentOrderStatus = async () => {
      const order = await tx.query.orders.findFirst({
        where: and(
          eq(orders.id, payload.orderId),
          eq(orders.organizationId, payload.organizationId),
          eq(orders.isPublicOrder, false)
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
        throw new HttpError(404, "Order not found for payment callback");
      }

      return order;
    };

    const existingPaymentTx = await tx.query.paymentTransactions.findFirst({
      where: and(
        eq(paymentTransactions.orderId, payload.orderId),
        eq(paymentTransactions.organizationId, payload.organizationId),
        eq(paymentTransactions.provider, INTERNAL_PAYMENT_PROVIDER),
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
            provider: INTERNAL_PAYMENT_PROVIDER,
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
      status === "paid" && ["draft", "pending"].includes(lockedOrder.status)
        ? "confirmed"
        : lockedOrder.status;

    const [updatedOrder] = await tx
      .update(orders)
      .set({
        status: nextStatus,
        paymentStatus:
          lockedOrder.paymentStatus === "paid" && status === "failed"
            ? lockedOrder.paymentStatus
            : targetPaymentStatus,
        paymentMethod: "gateway",
        updatedAt: now,
      })
      .where(
        and(
          eq(orders.id, payload.orderId),
          eq(orders.organizationId, payload.organizationId),
          eq(orders.isPublicOrder, false)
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

    // Outbox: insert event row trong cùng tx với payment + order update.
    // Side effects (income, loyalty) sẽ chạy ở worker với retry độc lập, không
    // làm rollback payment status nếu fail.
    const eventType: PaymentEventType =
      targetPaymentStatus === "paid" ? "payment.paid" : "payment.failed";
    const eventId = await recordPaymentEventTx(tx, {
      eventType,
      payload: {
        organizationId: payload.organizationId,
        orderId: payload.orderId,
        orderNumber: lockedOrder.orderNumber,
        customerId: lockedOrder.customerId ?? null,
        paymentTransactionId: existingPaymentTx.id,
        provider: INTERNAL_PAYMENT_PROVIDER,
        providerTransactionId: payload.providerTransactionId,
        amount: lockedOrder.total,
      },
    });
    pendingEventId = eventId;

    return updatedOrder;
  });

  // Sau commit: enqueue worker process event. Nếu enqueue fail (Redis down),
  // event vẫn nằm trong DB → sweeper script có thể re-enqueue sau.
  if (pendingEventId) {
    try {
      await enqueueProcessPaymentEventJob(pendingEventId);
    } catch {
      // Swallow: event đã lưu DB, worker sẽ pick up khi queue khôi phục.
    }
  }

  if (!updated) {
    throw new HttpError(404, "Order not found for payment callback");
  }

  await safeRefreshOrderDailyMetrics({
    organizationId: payload.organizationId,
    date: updated.createdAt,
  });

  return updated;
}

export async function confirmInternalOrderPaymentByProviderTransactionService(input: {
  providerTransactionId: string;
  status: PaymentCallbackStatus;
  callbackPayload?: unknown;
}) {
  const paymentTx = await db.query.paymentTransactions.findFirst({
    where: and(
      eq(paymentTransactions.provider, INTERNAL_PAYMENT_PROVIDER),
      eq(paymentTransactions.providerTransactionId, input.providerTransactionId)
    ),
    columns: {
      paymentToken: true,
    },
  });

  if (!paymentTx) {
    throw new HttpError(404, "Payment transaction not found");
  }

  if (!paymentTx.paymentToken) {
    throw new HttpError(400, "Payment transaction is missing payment token");
  }

  return confirmInternalOrderPaymentByTokenService(
    paymentTx.paymentToken,
    input.status,
    input.providerTransactionId,
    input.callbackPayload
  );
}

import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../../db";
import { orders, organization, paymentTransactions } from "../../db/schema";
import { env } from "../../config/env";
import { HttpError } from "../../lib/http-error";
import { createOrderIncomeIfMissingTx } from "../../lib/order-income";
import { safeRefreshOrderDailyMetrics } from "../../lib/order-daily-metrics";
import { buildPaymentToken, verifyPaymentToken } from "../../lib/payment-token";
import { type PublicPaymentProvider } from "../../lib/organization-metadata";
import {
  buildVnpayRedirectUrl,
  generateProviderTransactionId,
  getVnpayConfig,
} from "../../lib/payment-providers/vnpay.gateway";
import {
  isVnpayPaymentSuccess,
  verifyVnpayResponse,
} from "../../lib/vnpay";
import {
  buildInternalOrderFrontendUrl,
  confirmInternalOrderPaymentByProviderTransactionService,
  getInternalOrderPaymentRedirectContext,
} from "../order/order.payment.service";
import {
  buildPublicOrderFrontendUrl,
  failPendingPublicPaymentTransactionsTx,
  getOrganizationBySlug,
  listPendingPublicPaymentTransactionsTx,
  lockPublicOrderTx,
  PAYMENT_TOKEN_TTL_MS,
  restorePublicOrderStockIfNeededTx,
  VNPAY_PAYMENT_PROVIDER,
} from "./public-order.shared";

type PaymentCallbackStatus = "paid" | "failed";

type PublicPaymentInitResponse = {
  orderId: string;
  orderNumber: string;
  total: number;
  paymentStatus: string;
  provider: PublicPaymentProvider;
  paymentAction: "redirect_url";
  paymentToken: string;
  providerTransactionId: string;
  expiresInSeconds: number;
  paymentUrl: string;
};

function getPaymentSecret() {
  return env.PUBLIC_PAYMENT_SECRET;
}

function resolvePublicPaymentProvider(preferredProvider?: PublicPaymentProvider) {
  return preferredProvider ?? VNPAY_PAYMENT_PROVIDER;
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
}): PublicPaymentInitResponse {
  if (!input.paymentUrl) {
    throw new HttpError(500, "Khong tao duoc URL thanh toan VNPAY.");
  }

  return {
    orderId: input.orderId,
    orderNumber: input.orderNumber,
    total: input.total,
    paymentStatus: input.paymentStatus,
    provider: input.provider,
    paymentAction: "redirect_url",
    paymentToken: input.paymentToken,
    providerTransactionId: input.providerTransactionId,
    expiresInSeconds: Math.floor(PAYMENT_TOKEN_TTL_MS / 1000),
    paymentUrl: input.paymentUrl,
  };
}

export async function initPublicPaymentService(
  orgSlug: string,
  orderId: string,
  preferredProvider?: PublicPaymentProvider,
  clientIp?: string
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
      const paymentUrl = buildVnpayRedirectUrl({
        flow: "public",
        providerTransactionId: activePendingTx.providerTransactionId,
        orderNumber: lockedOrder.orderNumber,
        total: lockedOrder.total,
        clientIp,
        expireMinutes: env.PUBLIC_ORDER_TIMEOUT_MINUTES,
      });

      return buildPublicPaymentInitResponse({
        orderId: lockedOrder.id,
        orderNumber: lockedOrder.orderNumber,
        total: lockedOrder.total,
        paymentStatus: lockedOrder.paymentStatus,
        provider: paymentProvider,
        paymentToken: activePendingTx.paymentToken,
        providerTransactionId: activePendingTx.providerTransactionId,
        paymentUrl,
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
    const paymentUrl = buildVnpayRedirectUrl({
      flow: "public",
      providerTransactionId,
      orderNumber: lockedOrder.orderNumber,
      total: lockedOrder.total,
      clientIp,
      expireMinutes: env.PUBLIC_ORDER_TIMEOUT_MINUTES,
    });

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
      await restorePublicOrderStockIfNeededTx(tx, {
        organizationId: payload.organizationId,
        orderId: payload.orderId,
        orderNumber: lockedOrder.orderNumber,
        now,
        notes: `Payment failed for public order ${lockedOrder.orderNumber}`,
      });
    }

    if (targetPaymentStatus === "paid") {
      await createOrderIncomeIfMissingTx(tx, {
        organizationId: payload.organizationId,
        orderId: payload.orderId,
      });
    }

    return updatedOrder;
  });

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

type VnpayRedirectContext =
  | {
      kind: "public";
      paymentTx: NonNullable<
        Awaited<ReturnType<typeof getPublicPaymentTransactionByProviderTransactionId>>
      >;
      orgSlug: string;
      orderId: string;
      paymentStatus: string;
    }
  | {
      kind: "internal";
      paymentTx: NonNullable<
        Awaited<ReturnType<typeof getPublicPaymentTransactionByProviderTransactionId>>
      >;
      orderId: string;
      orderNumber: string;
      paymentStatus: string;
    };

async function getVnpayRedirectContext(
  providerTransactionId: string,
  provider: PublicPaymentProvider
): Promise<VnpayRedirectContext | null> {
  const paymentTx = await getPublicPaymentTransactionByProviderTransactionId(
    provider,
    providerTransactionId
  );

  if (!paymentTx) {
    return null;
  }

  const publicContext = await getPublicPaymentRedirectContext(
    providerTransactionId,
    provider
  );
  if (publicContext) {
    return {
      kind: "public",
      paymentTx,
      orgSlug: publicContext.orgSlug,
      orderId: publicContext.orderId,
      paymentStatus: publicContext.paymentStatus,
    };
  }

  const internalContext =
    await getInternalOrderPaymentRedirectContext(providerTransactionId);
  if (!internalContext) {
    return null;
  }

  return {
    kind: "internal",
    paymentTx,
    orderId: internalContext.orderId,
    orderNumber: internalContext.orderNumber,
    paymentStatus: internalContext.paymentStatus,
  };
}

function buildVnpayFrontendRedirectUrl(input: {
  context: VnpayRedirectContext;
  paymentStatus: "paid" | "failed";
  responseCode?: string;
  transactionStatus?: string;
  message?: string;
}) {
  if (input.context.kind === "public") {
    return buildPublicOrderFrontendUrl({
      orgSlug: input.context.orgSlug,
      orderId: input.context.orderId,
      paymentStatus: input.paymentStatus,
      provider: VNPAY_PAYMENT_PROVIDER,
      responseCode: input.responseCode,
      transactionStatus: input.transactionStatus,
      message: input.message,
    });
  }

  return buildInternalOrderFrontendUrl({
    orderId: input.context.orderId,
    paymentStatus: input.paymentStatus,
    responseCode: input.responseCode,
    transactionStatus: input.transactionStatus,
    message: input.message,
  });
}

async function confirmVnpayPaymentByProviderTransactionService(input: {
  context: VnpayRedirectContext;
  providerTransactionId: string;
  status: PaymentCallbackStatus;
  callbackPayload?: unknown;
}) {
  if (input.context.kind === "public") {
    return confirmPublicPaymentByProviderTransactionService({
      provider: VNPAY_PAYMENT_PROVIDER,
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

export async function handleVnpayReturnService(
  query: Record<string, string | string[] | undefined>
) {
  const fallbackUrl = new URL(env.FRONTEND_BASE_URL.replace(/\/$/, ""));
  const rawTxnRef =
    typeof query.vnp_TxnRef === "string"
      ? query.vnp_TxnRef
      : Array.isArray(query.vnp_TxnRef)
        ? (query.vnp_TxnRef[0] ?? "")
        : "";

  const redirectContext = rawTxnRef
    ? await getVnpayRedirectContext(rawTxnRef, VNPAY_PAYMENT_PROVIDER)
    : null;
  const verified = verifyVnpayResponse(query, getVnpayConfig("public").hashSecret);

  if (!verified.isValid) {
    if (redirectContext) {
      return buildVnpayFrontendRedirectUrl({
        context: redirectContext,
        paymentStatus: "failed",
        message: "Chu ky VNPAY khong hop le.",
      });
    }

    fallbackUrl.searchParams.set("paymentStatus", "failed");
    fallbackUrl.searchParams.set("paymentProvider", VNPAY_PAYMENT_PROVIDER);
    fallbackUrl.searchParams.set("paymentMessage", "Chu ky VNPAY khong hop le.");
    return fallbackUrl.toString();
  }

  const providerTransactionId = verified.params.vnp_TxnRef ?? "";
  const context =
    redirectContext ??
    (providerTransactionId
      ? await getVnpayRedirectContext(providerTransactionId, VNPAY_PAYMENT_PROVIDER)
      : null);

  if (!context) {
    fallbackUrl.searchParams.set("paymentStatus", "failed");
    fallbackUrl.searchParams.set("paymentProvider", VNPAY_PAYMENT_PROVIDER);
    fallbackUrl.searchParams.set("paymentMessage", "Khong tim thay giao dich thanh toan.");
    return fallbackUrl.toString();
  }

  const expectedAmount = Math.round(context.paymentTx.amount * 100);
  const receivedAmount = Number.parseInt(verified.params.vnp_Amount ?? "0", 10);

  if (!Number.isFinite(receivedAmount) || receivedAmount !== expectedAmount) {
    return buildVnpayFrontendRedirectUrl({
      context,
      paymentStatus: "failed",
      responseCode: verified.params.vnp_ResponseCode,
      transactionStatus: verified.params.vnp_TransactionStatus,
      message: "So tien VNPAY khong khop voi don hang.",
    });
  }

  const status: PaymentCallbackStatus = isVnpayPaymentSuccess(verified.params)
    ? "paid"
    : "failed";

  try {
    await confirmVnpayPaymentByProviderTransactionService({
      context,
      providerTransactionId,
      status,
      callbackPayload: {
        source: "vnpay_return",
        params: verified.params,
      },
    });
  } catch (error) {
    if (!(error instanceof HttpError) || error.statusCode !== 409) {
      throw error;
    }
  }

  return buildVnpayFrontendRedirectUrl({
    context,
    paymentStatus: status === "paid" ? "paid" : "failed",
    responseCode: verified.params.vnp_ResponseCode,
    transactionStatus: verified.params.vnp_TransactionStatus,
    message:
      status === "paid"
        ? "Thanh toan VNPAY thanh cong."
        : "Thanh toan VNPAY khong thanh cong.",
  });
}

export async function handleVnpayIpnService(
  query: Record<string, string | string[] | undefined>
) {
  const verified = verifyVnpayResponse(query, getVnpayConfig("public").hashSecret);
  if (!verified.isValid) {
    return {
      RspCode: "97",
      Message: "Invalid signature",
    };
  }

  const providerTransactionId = verified.params.vnp_TxnRef ?? "";
  if (!providerTransactionId) {
    return {
      RspCode: "01",
      Message: "Order not found",
    };
  }

  const paymentTx = await getPublicPaymentTransactionByProviderTransactionId(
    VNPAY_PAYMENT_PROVIDER,
    providerTransactionId
  );
  if (!paymentTx) {
    return {
      RspCode: "01",
      Message: "Order not found",
    };
  }

  const expectedAmount = Math.round(paymentTx.amount * 100);
  const receivedAmount = Number.parseInt(verified.params.vnp_Amount ?? "0", 10);
  if (!Number.isFinite(receivedAmount) || receivedAmount !== expectedAmount) {
    return {
      RspCode: "04",
      Message: "Invalid amount",
    };
  }

  if (paymentTx.status !== "pending") {
    return {
      RspCode: "02",
      Message: "Order already confirmed",
    };
  }

  const status: PaymentCallbackStatus = isVnpayPaymentSuccess(verified.params)
    ? "paid"
    : "failed";
  const redirectContext = await getVnpayRedirectContext(
    providerTransactionId,
    VNPAY_PAYMENT_PROVIDER
  );

  if (!redirectContext) {
    return {
      RspCode: "01",
      Message: "Order not found",
    };
  }

  try {
    await confirmVnpayPaymentByProviderTransactionService({
      context: redirectContext,
      providerTransactionId,
      status,
      callbackPayload: {
        source: "vnpay_ipn",
        params: verified.params,
      },
    });

    return {
      RspCode: "00",
      Message: "Confirm success",
    };
  } catch (error) {
    if (error instanceof HttpError && error.statusCode === 409) {
      return {
        RspCode: "02",
        Message: "Order already confirmed",
      };
    }

    return {
      RspCode: "99",
      Message: "Unknown error",
    };
  }
}

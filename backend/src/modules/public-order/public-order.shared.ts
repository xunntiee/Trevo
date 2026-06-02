import { and, desc, eq, sql } from "drizzle-orm";
import { env } from "../../config/env";
import { db } from "../../db";
import { orderItems, orders, organization, paymentTransactions } from "../../db/schema";
import { HttpError } from "../../lib/http-error";
import { type PublicPaymentProvider } from "../../lib/organization-metadata";
import {
  createStockTransactionsTx,
  getReferenceStockMovementState,
} from "../stock/stock.shared";

export type PublicOrderTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const PUBLIC_ORDER_TIMEOUT_MS =
  env.PUBLIC_ORDER_TIMEOUT_MINUTES * 60 * 1000;
export const PAYMENT_TOKEN_TTL_MS = PUBLIC_ORDER_TIMEOUT_MS;
export const VNPAY_PAYMENT_PROVIDER: PublicPaymentProvider = "vnpay";
export const PUBLIC_ORDER_TIMEOUT_CANCEL_REASON = "payment_timeout";

export class PublicOrderCleanupConflictError extends Error {}

export function buildPublicOrderFrontendUrl(input: {
  orgSlug: string;
  orderId: string;
  paymentStatus: string;
  provider: PublicPaymentProvider;
  responseCode?: string;
  transactionStatus?: string;
  message?: string;
}) {
  const url = new URL(
    `${env.FRONTEND_BASE_URL.replace(/\/$/, "")}/${input.orgSlug}/order/${input.orderId}`
  );
  url.searchParams.set("paymentStatus", input.paymentStatus);
  url.searchParams.set("paymentProvider", input.provider);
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

export async function getOrganizationBySlug(orgSlug: string) {
  const org = await db.query.organization.findFirst({
    where: eq(organization.slug, orgSlug),
    columns: {
      id: true,
      name: true,
      slug: true,
      logo: true,
      metadata: true,
    },
  });

  if (!org) {
    throw new HttpError(404, "Store not found");
  }

  return org;
}

export async function lockPublicOrderTx(
  tx: PublicOrderTx,
  input: {
    organizationId: string;
    orderId: string;
    requirePendingLifecycle?: boolean;
  }
) {
  const filters = [
    eq(orders.id, input.orderId),
    eq(orders.organizationId, input.organizationId),
    eq(orders.isPublicOrder, true),
  ];

  if (input.requirePendingLifecycle) {
    filters.push(
      eq(orders.status, "pending"),
      eq(orders.paymentStatus, "pending"),
      eq(orders.shippingStatus, "pending")
    );
  }

  const [lockedOrder] = await tx
    .update(orders)
    .set({
      updatedAt: sql`${orders.updatedAt}`,
    })
    .where(and(...filters))
    .returning({
      id: orders.id,
      organizationId: orders.organizationId,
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

export async function listPendingPublicPaymentTransactionsTx(
  tx: PublicOrderTx,
  organizationId: string,
  orderId: string
) {
  return tx.query.paymentTransactions.findMany({
    where: and(
      eq(paymentTransactions.organizationId, organizationId),
      eq(paymentTransactions.orderId, orderId),
      eq(paymentTransactions.status, "pending")
    ),
    columns: {
      id: true,
      provider: true,
      paymentToken: true,
      providerTransactionId: true,
      initiatedAt: true,
    },
    orderBy: [desc(paymentTransactions.initiatedAt)],
  });
}

export function getLatestPublicOrderActivityMs(
  orderCreatedAt: Date | string,
  pendingPaymentRows: Array<{ initiatedAt: Date | string }>
) {
  const orderCreatedAtMs = new Date(orderCreatedAt).getTime();
  const latestPaymentActivityMs = pendingPaymentRows.reduce((latest, row) => {
    return Math.max(latest, new Date(row.initiatedAt).getTime());
  }, 0);

  return Math.max(orderCreatedAtMs, latestPaymentActivityMs);
}

export async function failPendingPublicPaymentTransactionsTx(
  tx: PublicOrderTx,
  input: {
    organizationId: string;
    orderId: string;
    now: Date;
    reason: "timeout_cleanup" | "replaced_by_new_init";
    expectedPendingCount?: number;
  }
) {
  const callbackPayload = {
    source: input.reason,
    provider: "system_cleanup",
    status: "failed",
    handledAt: input.now.toISOString(),
  };

  const failedRows = await tx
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

  if (
    input.expectedPendingCount !== undefined &&
    failedRows.length !== input.expectedPendingCount
  ) {
    throw new PublicOrderCleanupConflictError(
      "Pending payment transactions changed while finalizing public order"
    );
  }

  return failedRows;
}

export function buildPublicOrderStockTransactions(
  items: Array<{ productId: string; quantity: number }>,
  input: {
    organizationId: string;
    orderId: string;
    orderNumber: string;
    type: "in" | "out";
    notes: string;
    createdAt: Date;
  }
) {
  return items.map((item) => ({
    organizationId: input.organizationId,
    productId: item.productId,
    type: input.type,
    quantity: item.quantity,
    referenceType: "order",
    referenceId: input.orderId,
    notes: input.notes,
    createdAt: input.createdAt,
  }));
}

export async function restorePublicOrderStockIfNeededTx(
  tx: PublicOrderTx,
  input: {
    organizationId: string;
    orderId: string;
    orderNumber: string;
    now: Date;
    notes: string;
  }
) {
  const stockState = await getReferenceStockMovementState(
    input.organizationId,
    "order",
    input.orderId,
    tx
  );

  if (!stockState.hasOutbound || stockState.hasInbound) {
    return false;
  }

  const existingItems = await tx.query.orderItems.findMany({
    where: eq(orderItems.orderId, input.orderId),
    columns: {
      productId: true,
      quantity: true,
    },
  });

  await createStockTransactionsTx(
    tx,
    buildPublicOrderStockTransactions(existingItems, {
      organizationId: input.organizationId,
      orderId: input.orderId,
      orderNumber: input.orderNumber,
      type: "in",
      notes: input.notes,
      createdAt: input.now,
    })
  );

  return true;
}

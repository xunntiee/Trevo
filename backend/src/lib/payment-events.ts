import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../db";
import { paymentEvents } from "../db/schema";
import { env } from "../config/env";
import { createOrderIncomeIfMissingTx, createOrderRefundExpenseIfMissingTx } from "./order-income";
import { syncCustomerLoyaltyTx } from "../modules/customer/customer-loyalty";
import { logger } from "./logger";

type DbInsertable = Pick<typeof db, "insert">;

export type PaymentEventType = "payment.paid" | "payment.failed" | "payment.refunded";

export type PaymentEventPayload = {
  organizationId: string;
  orderId: string;
  orderNumber: string;
  customerId?: string | null;
  paymentTransactionId?: string | null;
  provider: string;
  providerTransactionId?: string | null;
  amount: number;
};

/**
 * INSERT 1 row vào outbox. Phải gọi TRONG transaction cùng với update payment +
 * orders để đảm bảo atomic (event chỉ tồn tại khi payment status đã thay đổi).
 */
export async function recordPaymentEventTx(
  tx: DbInsertable,
  input: {
    eventType: PaymentEventType;
    payload: PaymentEventPayload;
  }
) {
  const id = randomUUID();
  await tx.insert(paymentEvents).values({
    id,
    organizationId: input.payload.organizationId,
    orderId: input.payload.orderId,
    paymentTransactionId: input.payload.paymentTransactionId ?? null,
    eventType: input.eventType,
    payload: input.payload,
    status: "pending",
    attempts: 0,
  });
  return id;
}

/**
 * Process 1 payment event — gọi từ worker. Idempotent: nếu đã processed thì
 * skip ngay. Side effects (income, loyalty) tự idempotent (check exists).
 *
 * Throw ra để BullMQ retry. Trước khi throw, mark attempts++ + last_error.
 */
export async function processPaymentEvent(eventId: string) {
  const event = await db.query.paymentEvents.findFirst({
    where: eq(paymentEvents.id, eventId),
  });

  if (!event) {
    logger.warn("payment-event: not found, skipping", { eventId });
    return;
  }

  if (event.status === "processed") {
    return; // idempotent
  }

  const payload = (event.payload ?? {}) as PaymentEventPayload;

  try {
    if (event.eventType === "payment.paid") {
      await db.transaction(async (tx) => {
        await createOrderIncomeIfMissingTx(tx, {
          organizationId: payload.organizationId,
          orderId: payload.orderId,
        });

        if (env.LOYALTY_ENABLED && payload.customerId) {
          await syncCustomerLoyaltyTx(tx, {
            organizationId: payload.organizationId,
            customerId: payload.customerId,
            now: new Date(),
            referenceId: payload.orderId,
            referenceLabel: payload.orderNumber,
            referenceType: "order",
          });
        }
      });
    } else if (event.eventType === "payment.refunded") {
      await db.transaction(async (tx) => {
        await createOrderRefundExpenseIfMissingTx(tx, {
          organizationId: payload.organizationId,
          orderId: payload.orderId,
          reason: "Hoàn tiền sau callback payment",
        });

        if (env.LOYALTY_ENABLED && payload.customerId) {
          await syncCustomerLoyaltyTx(tx, {
            organizationId: payload.organizationId,
            customerId: payload.customerId,
            now: new Date(),
            referenceId: payload.orderId,
            referenceLabel: payload.orderNumber,
            referenceType: "order",
          });
        }
      });
    }
    // payment.failed: không có side effect cần xử lý. Vẫn mark processed để
    // có audit trail "đã thấy event".

    await db
      .update(paymentEvents)
      .set({
        status: "processed",
        processedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(paymentEvents.id, eventId));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await db
      .update(paymentEvents)
      .set({
        attempts: sql`${paymentEvents.attempts} + 1`,
        lastError: message.slice(0, 1000),
        updatedAt: new Date(),
      })
      .where(eq(paymentEvents.id, eventId));

    // Sau N attempt fail → mark "failed" để stop retry (BullMQ tự stop sau 3 lần
    // nhưng giữ status pending → worker khác có thể thử lại). Đây là final.
    if (event.attempts >= 5) {
      await db
        .update(paymentEvents)
        .set({ status: "failed", updatedAt: new Date() })
        .where(and(eq(paymentEvents.id, eventId)));
      logger.error("payment-event: marked as permanently failed", {
        eventId,
        attempts: event.attempts + 1,
        message,
      });
      return; // don't throw — BullMQ stop retrying
    }

    throw error; // BullMQ retry
  }
}

import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { expenses, incomes, orders } from "../db/schema";

type DbClient = Pick<typeof db, "query" | "insert">;

// Idempotently records an "orders" cashflow income row for a paid order.
// Used by both the internal POS payment flow and the public storefront flow.
// Safe to call multiple times — the lookup keys (referenceId, categoryId) act
// as the dedup window.
export async function createOrderIncomeIfMissingTx(
  client: DbClient,
  input: {
    organizationId: string;
    orderId: string;
    userId?: string | null;
  }
) {
  const existing = await client.query.incomes.findFirst({
    where: and(
      eq(incomes.referenceId, input.orderId),
      eq(incomes.categoryId, "orders")
    ),
    columns: { id: true },
  });

  if (existing) {
    return;
  }

  const order = await client.query.orders.findFirst({
    where: and(
      eq(orders.id, input.orderId),
      eq(orders.organizationId, input.organizationId)
    ),
    columns: {
      id: true,
      orderNumber: true,
      total: true,
      notes: true,
      createdAt: true,
    },
  });

  if (!order) {
    return;
  }

  const orderDate = new Date(order.createdAt);
  await client.insert(incomes).values({
    id: randomUUID(),
    organizationId: input.organizationId,
    name: order.orderNumber,
    categoryId: "orders",
    referenceId: order.id,
    amount: order.total,
    expectedDate: orderDate,
    receivedDate: orderDate,
    notes: order.notes,
    createdBy: input.userId ?? null,
    createdAt: orderDate,
    updatedAt: orderDate,
  });
}

export async function createOrderRefundExpenseIfMissingTx(
  client: DbClient,
  input: {
    organizationId: string;
    orderId: string;
    userId?: string | null;
    reason?: string | null;
    now?: Date;
  }
) {
  const existing = await client.query.expenses.findFirst({
    where: and(
      eq(expenses.referenceId, input.orderId),
      eq(expenses.categoryId, "refund")
    ),
    columns: { id: true },
  });

  if (existing) {
    return;
  }

  const order = await client.query.orders.findFirst({
    where: and(
      eq(orders.id, input.orderId),
      eq(orders.organizationId, input.organizationId)
    ),
    columns: {
      id: true,
      orderNumber: true,
      total: true,
      createdAt: true,
    },
  });

  if (!order || order.total <= 0) {
    return;
  }

  const refundDate = input.now ?? new Date();
  await client.insert(expenses).values({
    id: randomUUID(),
    organizationId: input.organizationId,
    name: `Hoàn tiền: ${order.orderNumber}`,
    categoryId: "refund",
    referenceId: order.id,
    amount: order.total,
    dueDate: refundDate,
    completedDate: refundDate,
    notes: input.reason ?? null,
    createdBy: input.userId ?? null,
    createdAt: refundDate,
    updatedAt: refundDate,
  });
}

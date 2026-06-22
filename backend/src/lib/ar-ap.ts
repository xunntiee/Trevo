import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db";
import {
  customers,
  expenses,
  orders,
  payables,
  purchaseOrders,
  receivables,
} from "../db/schema";

type DbClient = typeof db;
type DebtSyncClient = Pick<DbClient, "query" | "insert" | "update" | "select">;

export type ReceivableStatus =
  | "unpaid"
  | "partial"
  | "paid"
  | "overdue"
  | "cancelled";

export type PayableStatus =
  | "unpaid"
  | "partial"
  | "paid"
  | "overdue"
  | "cancelled";

export type ReceivableDetail = {
  id: string;
  documentCode: string;
  documentDate: string;
  dueDate: string;
  currency: string;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  status: ReceivableStatus;
  notes: string | null;
};

export type PayableDetail = {
  id: string;
  documentCode: string;
  documentDate: string;
  dueDate: string;
  currency: string;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  status: PayableStatus;
  notes: string | null;
};

function addDays(base: Date, days: number) {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

function resolveDebtStatus(input: {
  totalAmount: number;
  paidAmount: number;
  dueDate: Date;
  now: Date;
  cancelled?: boolean;
}): ReceivableStatus {
  if (input.cancelled) {
    return "cancelled";
  }

  const outstanding = Math.max(input.totalAmount - input.paidAmount, 0);
  if (outstanding <= 0) {
    return "paid";
  }

  if (input.paidAmount > 0) {
    return input.dueDate.getTime() < input.now.getTime() ? "overdue" : "partial";
  }

  return input.dueDate.getTime() < input.now.getTime() ? "overdue" : "unpaid";
}

export function getEffectiveDebtStatus(input: {
  status: ReceivableStatus | PayableStatus;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  dueDate: Date;
  now: Date;
}) {
  if (input.status === "cancelled") {
    return "cancelled";
  }

  if (input.outstandingAmount <= 0 || input.paidAmount >= input.totalAmount) {
    return "paid";
  }

  if (input.dueDate.getTime() < input.now.getTime()) {
    return "overdue";
  }

  if (input.paidAmount > 0) {
    return "partial";
  }

  return "unpaid";
}

export async function refreshCustomerDebtSummaryTx(
  client: DebtSyncClient,
  input: {
    organizationId: string;
    customerId: string;
    now?: Date;
  }
) {
  const rows = await client
    .select({
      total: sql<number>`coalesce(sum(${receivables.outstandingAmount}), 0)`,
    })
    .from(receivables)
    .where(
      and(
        eq(receivables.organizationId, input.organizationId),
        eq(receivables.customerId, input.customerId),
        inArray(receivables.status, ["unpaid", "partial", "overdue"])
      )
    );

  const debt = Number(rows[0]?.total ?? 0);
  await client
    .update(customers)
    .set({
      currentDebt: debt,
      updatedAt: input.now ?? new Date(),
    })
    .where(
      and(
        eq(customers.organizationId, input.organizationId),
        eq(customers.id, input.customerId)
      )
    );
}

export async function syncReceivableForOrderTx(
  client: DebtSyncClient,
  input: {
    organizationId: string;
    orderId: string;
    userId?: string | null;
    now?: Date;
  }
) {
  const now = input.now ?? new Date();
  const order = await client.query.orders.findFirst({
    where: and(eq(orders.id, input.orderId), eq(orders.organizationId, input.organizationId)),
    columns: {
      id: true,
      customerId: true,
      orderNumber: true,
      status: true,
      paymentStatus: true,
      total: true,
      notes: true,
      createdAt: true,
    },
  });

  if (!order) {
    return;
  }

  const existing = await client.query.receivables.findFirst({
    where: and(
      eq(receivables.organizationId, input.organizationId),
      eq(receivables.orderId, input.orderId)
    ),
  });

  const cancelled =
    order.status === "cancelled" ||
    order.paymentStatus === "failed" ||
    order.paymentStatus === "refunded";

  if (!order.customerId || Number(order.total) <= 0) {
    if (existing) {
      await client
        .update(receivables)
        .set({
          paidAmount: existing.totalAmount,
          outstandingAmount: 0,
          status: "cancelled",
          updatedAt: now,
        })
        .where(eq(receivables.id, existing.id));
      await refreshCustomerDebtSummaryTx(client, {
        organizationId: input.organizationId,
        customerId: existing.customerId,
        now,
      });
    }
    return;
  }

  const customer = await client.query.customers.findFirst({
    where: and(
      eq(customers.id, order.customerId),
      eq(customers.organizationId, input.organizationId)
    ),
    columns: {
      id: true,
      paymentTermsDays: true,
    },
  });

  if (!customer) {
    return;
  }

  const documentDate = new Date(order.createdAt);
  const dueDate = addDays(documentDate, Math.max(customer.paymentTermsDays ?? 0, 0));
  const totalAmount = Number(order.total);
  const paidAmount = order.paymentStatus === "paid" ? totalAmount : 0;
  const outstandingAmount = cancelled ? 0 : Math.max(totalAmount - paidAmount, 0);
  const status = resolveDebtStatus({
    totalAmount,
    paidAmount,
    dueDate,
    now,
    cancelled,
  });

  if (existing) {
    await client
      .update(receivables)
      .set({
        customerId: customer.id,
        documentCode: order.orderNumber,
        documentDate,
        dueDate,
        totalAmount,
        paidAmount,
        outstandingAmount,
        status,
        notes: order.notes,
        updatedAt: now,
      })
      .where(eq(receivables.id, existing.id));
  } else if (!cancelled && paidAmount < totalAmount) {
    await client.insert(receivables).values({
      id: randomUUID(),
      organizationId: input.organizationId,
      customerId: customer.id,
      orderId: order.id,
      documentCode: order.orderNumber,
      documentDate,
      dueDate,
      currency: "VND",
      totalAmount,
      paidAmount,
      outstandingAmount,
      status,
      notes: order.notes,
      createdBy: input.userId ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  await refreshCustomerDebtSummaryTx(client, {
    organizationId: input.organizationId,
    customerId: customer.id,
    now,
  });
}

export async function syncPayableForPurchaseOrderTx(
  client: DebtSyncClient,
  input: {
    organizationId: string;
    purchaseOrderId: string;
    userId?: string | null;
    now?: Date;
  }
) {
  const now = input.now ?? new Date();
  const purchaseOrder = await client.query.purchaseOrders.findFirst({
    where: and(
      eq(purchaseOrders.id, input.purchaseOrderId),
      eq(purchaseOrders.organizationId, input.organizationId)
    ),
    columns: {
      id: true,
      supplierId: true,
      purchaseNumber: true,
      status: true,
      totalCost: true,
      notes: true,
      orderedAt: true,
      receivedAt: true,
      createdAt: true,
    },
  });

  if (!purchaseOrder) {
    return;
  }

  const existing = await client.query.payables.findFirst({
    where: and(
      eq(payables.organizationId, input.organizationId),
      eq(payables.purchaseOrderId, input.purchaseOrderId)
    ),
  });

  const relatedExpense = await client.query.expenses.findFirst({
    where: and(
      eq(expenses.organizationId, input.organizationId),
      eq(expenses.categoryId, "stock_in"),
      eq(expenses.referenceId, input.purchaseOrderId)
    ),
    columns: {
      amount: true,
      dueDate: true,
    },
  });

  const totalAmount = Number(relatedExpense?.amount ?? 0);
  const cancelled = purchaseOrder.status === "cancelled";
  const hasOperationalReceipt =
    purchaseOrder.status === "partially_received" || purchaseOrder.status === "received";

  if (!hasOperationalReceipt || totalAmount <= 0) {
    if (existing) {
      await client
        .update(payables)
        .set({
          paidAmount: cancelled ? existing.totalAmount : existing.paidAmount,
          outstandingAmount: 0,
          status: "cancelled",
          updatedAt: now,
        })
        .where(eq(payables.id, existing.id));
    }
    return;
  }

  const documentDate = new Date(
    relatedExpense?.dueDate ??
      purchaseOrder.receivedAt ??
      purchaseOrder.orderedAt ??
      purchaseOrder.createdAt
  );
  const dueDate = new Date(relatedExpense?.dueDate ?? documentDate);
  const paidAmount = 0;
  const outstandingAmount = cancelled ? 0 : totalAmount;
  const status = resolveDebtStatus({
    totalAmount,
    paidAmount,
    dueDate,
    now,
    cancelled,
  }) as PayableStatus;

  if (existing) {
    await client
      .update(payables)
      .set({
        supplierId: purchaseOrder.supplierId,
        documentCode: purchaseOrder.purchaseNumber,
        documentDate,
        dueDate,
        totalAmount,
        paidAmount,
        outstandingAmount,
        status,
        notes: purchaseOrder.notes,
        updatedAt: now,
      })
      .where(eq(payables.id, existing.id));
  } else if (!cancelled) {
    await client.insert(payables).values({
      id: randomUUID(),
      organizationId: input.organizationId,
      supplierId: purchaseOrder.supplierId,
      purchaseOrderId: purchaseOrder.id,
      documentCode: purchaseOrder.purchaseNumber,
      documentDate,
      dueDate,
      currency: "VND",
      totalAmount,
      paidAmount,
      outstandingAmount,
      status,
      notes: purchaseOrder.notes,
      createdBy: input.userId ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }
}

export async function getCustomerReceivableSummary(
  organizationId: string,
  customerId: string
) {
  const now = new Date();
  const [row] = await db
    .select({
      totalReceivable: sql<number>`coalesce(sum(${receivables.outstandingAmount}), 0)`,
      overdueReceivable:
        sql<number>`coalesce(sum(case when ${receivables.outstandingAmount} > 0 and ${receivables.dueDate} < ${now} then ${receivables.outstandingAmount} else 0 end), 0)`,
      nextDueDate: sql<Date | null>`min(case when ${receivables.outstandingAmount} > 0 then ${receivables.dueDate} else null end)`,
      openReceivableCount:
        sql<number>`coalesce(sum(case when ${receivables.outstandingAmount} > 0 then 1 else 0 end), 0)`,
    })
    .from(receivables)
    .where(
      and(
        eq(receivables.organizationId, organizationId),
        eq(receivables.customerId, customerId)
      )
    );

  return {
    totalReceivable: Number(row?.totalReceivable ?? 0),
    overdueReceivable: Number(row?.overdueReceivable ?? 0),
    openReceivableCount: Number(row?.openReceivableCount ?? 0),
    nextDueDate: row?.nextDueDate ? new Date(row.nextDueDate).toISOString() : null,
  };
}

export async function getReceivableByOrderId(
  organizationId: string,
  orderId: string
): Promise<ReceivableDetail | null> {
  const now = new Date();
  const row = await db.query.receivables.findFirst({
    where: and(
      eq(receivables.organizationId, organizationId),
      eq(receivables.orderId, orderId)
    ),
    columns: {
      id: true,
      documentCode: true,
      documentDate: true,
      dueDate: true,
      currency: true,
      totalAmount: true,
      paidAmount: true,
      outstandingAmount: true,
      status: true,
      notes: true,
    },
  });

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    documentCode: row.documentCode,
    documentDate: new Date(row.documentDate).toISOString(),
    dueDate: new Date(row.dueDate).toISOString(),
    currency: row.currency,
    totalAmount: Number(row.totalAmount),
    paidAmount: Number(row.paidAmount),
    outstandingAmount: Number(row.outstandingAmount),
    status: getEffectiveDebtStatus({
      status: row.status as ReceivableStatus,
      totalAmount: Number(row.totalAmount),
      paidAmount: Number(row.paidAmount),
      outstandingAmount: Number(row.outstandingAmount),
      dueDate: new Date(row.dueDate),
      now,
    }) as ReceivableStatus,
    notes: row.notes ?? null,
  };
}

export async function getSupplierPayableSummary(
  organizationId: string,
  supplierId: string
) {
  const now = new Date();
  const [row] = await db
    .select({
      totalPayable: sql<number>`coalesce(sum(${payables.outstandingAmount}), 0)`,
      overduePayable:
        sql<number>`coalesce(sum(case when ${payables.outstandingAmount} > 0 and ${payables.dueDate} < ${now} then ${payables.outstandingAmount} else 0 end), 0)`,
      nextDueDate: sql<Date | null>`min(case when ${payables.outstandingAmount} > 0 then ${payables.dueDate} else null end)`,
      openPayableCount:
        sql<number>`coalesce(sum(case when ${payables.outstandingAmount} > 0 then 1 else 0 end), 0)`,
    })
    .from(payables)
    .where(
      and(eq(payables.organizationId, organizationId), eq(payables.supplierId, supplierId))
    );

  return {
    totalPayable: Number(row?.totalPayable ?? 0),
    overduePayable: Number(row?.overduePayable ?? 0),
    openPayableCount: Number(row?.openPayableCount ?? 0),
    nextDueDate: row?.nextDueDate ? new Date(row.nextDueDate).toISOString() : null,
  };
}

export async function getPayableByPurchaseOrderId(
  organizationId: string,
  purchaseOrderId: string
): Promise<PayableDetail | null> {
  const now = new Date();
  const row = await db.query.payables.findFirst({
    where: and(
      eq(payables.organizationId, organizationId),
      eq(payables.purchaseOrderId, purchaseOrderId)
    ),
    columns: {
      id: true,
      documentCode: true,
      documentDate: true,
      dueDate: true,
      currency: true,
      totalAmount: true,
      paidAmount: true,
      outstandingAmount: true,
      status: true,
      notes: true,
    },
  });

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    documentCode: row.documentCode,
    documentDate: new Date(row.documentDate).toISOString(),
    dueDate: new Date(row.dueDate).toISOString(),
    currency: row.currency,
    totalAmount: Number(row.totalAmount),
    paidAmount: Number(row.paidAmount),
    outstandingAmount: Number(row.outstandingAmount),
    status: getEffectiveDebtStatus({
      status: row.status as PayableStatus,
      totalAmount: Number(row.totalAmount),
      paidAmount: Number(row.paidAmount),
      outstandingAmount: Number(row.outstandingAmount),
      dueDate: new Date(row.dueDate),
      now,
    }) as PayableStatus,
    notes: row.notes ?? null,
  };
}

import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  expenses,
  products,
  purchaseOrderItems,
  purchaseOrders,
  suppliers,
} from "../../db/schema";
import { assertOwnScope, resolveAccess } from "../../lib/access-control";
import {
  getPayableByPurchaseOrderId,
  syncPayableForPurchaseOrderTx,
} from "../../lib/ar-ap";
import { createAuditLogTx } from "../../lib/audit-log";
import { invalidateStockCatalogCaches } from "../../lib/catalog-cache";
import { HttpError } from "../../lib/http-error";
import { safeRefreshOrderDailyMetrics } from "../../lib/order-daily-metrics";
import { unaccentIlike } from "../../lib/sql-helpers";
import { ensureSupplierBelongsOrg } from "../supplier/supplier.service";
import { createStockTransactionsTx } from "../stock/stock.shared";

type PurchaseOrderStatus =
  | "draft"
  | "ordered"
  | "partially_received"
  | "received"
  | "cancelled";

type ListPurchaseOrdersInput = {
  organizationId: string;
  userId?: string;
  page?: number;
  limit?: number;
  search?: string;
  supplierId?: string;
  status?: PurchaseOrderStatus;
};

type CreatePurchaseOrderInput = {
  organizationId: string;
  userId?: string;
  supplierId: string;
  notes?: string | null;
  items: Array<{
    productId: string;
    quantity: number;
    unitCost?: number;
  }>;
};

type ReceivePurchaseOrderItemInput = {
  itemId: string;
  quantity: number;
};

type PurchaseOrderListRow = {
  id: string;
  organizationId: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string | null;
  purchaseNumber: string;
  status: PurchaseOrderStatus;
  notes: string | null;
  totalCost: number;
  orderedAt: string | null;
  receivedAt: string | null;
  cancelledAt: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

function generatePurchaseNumber() {
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `PO-${stamp}-${suffix}`;
}

function toIsoString(value: Date | string | null | undefined) {
  if (!value) {
    return null;
  }

  return value instanceof Date ? value.toISOString() : value;
}

function getPurchaseOrderItemPendingQuantity(item: {
  quantity: number;
  receivedQuantity: number;
}) {
  return Math.max(item.quantity - item.receivedQuantity, 0);
}

function summarizeReceiptProgress(
  items: Array<{
    quantity: number;
    receivedQuantity: number;
  }>
) {
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalReceivedQuantity = items.reduce(
    (sum, item) => sum + item.receivedQuantity,
    0
  );

  return {
    totalQuantity,
    totalReceivedQuantity,
    pendingQuantity: Math.max(totalQuantity - totalReceivedQuantity, 0),
  };
}

async function attachListAggregates(rows: PurchaseOrderListRow[]) {
  if (rows.length === 0) {
    return [];
  }

  const orderIds = rows.map((row) => row.id);
  const aggregateRows = await db
    .select({
      purchaseOrderId: purchaseOrderItems.purchaseOrderId,
      itemCount: sql<number>`count(*)`,
      totalQuantity: sql<number>`coalesce(sum(${purchaseOrderItems.quantity}), 0)`,
      totalReceivedQuantity:
        sql<number>`coalesce(sum(${purchaseOrderItems.receivedQuantity}), 0)`,
    })
    .from(purchaseOrderItems)
    .where(inArray(purchaseOrderItems.purchaseOrderId, orderIds))
    .groupBy(purchaseOrderItems.purchaseOrderId);

  const aggregateByOrderId = new Map(
    aggregateRows.map((row) => [
      row.purchaseOrderId,
      {
        itemCount: Number(row.itemCount),
        totalQuantity: Number(row.totalQuantity),
        totalReceivedQuantity: Number(row.totalReceivedQuantity),
      },
    ])
  );

  return rows.map((row) => {
    const aggregate = aggregateByOrderId.get(row.id) ?? {
      itemCount: 0,
      totalQuantity: 0,
      totalReceivedQuantity: 0,
    };

    return {
      ...row,
      itemCount: aggregate.itemCount,
      totalQuantity: aggregate.totalQuantity,
      totalReceivedQuantity: aggregate.totalReceivedQuantity,
      pendingQuantity: Math.max(
        aggregate.totalQuantity - aggregate.totalReceivedQuantity,
        0
      ),
    };
  });
}

async function getPurchaseOrderHeaderById(organizationId: string, id: string) {
  const rows = await db
    .select({
      id: purchaseOrders.id,
      organizationId: purchaseOrders.organizationId,
      supplierId: purchaseOrders.supplierId,
      supplierName: suppliers.name,
      supplierCode: suppliers.code,
      supplierContactPerson: suppliers.contactPerson,
      supplierPhone: suppliers.phone,
      supplierEmail: suppliers.email,
      supplierAddress: suppliers.address,
      purchaseNumber: purchaseOrders.purchaseNumber,
      status: purchaseOrders.status,
      notes: purchaseOrders.notes,
      totalCost: purchaseOrders.totalCost,
      orderedAt: purchaseOrders.orderedAt,
      receivedAt: purchaseOrders.receivedAt,
      cancelledAt: purchaseOrders.cancelledAt,
      createdBy: purchaseOrders.createdBy,
      createdAt: purchaseOrders.createdAt,
      updatedAt: purchaseOrders.updatedAt,
    })
    .from(purchaseOrders)
    .innerJoin(suppliers, eq(suppliers.id, purchaseOrders.supplierId))
    .where(
      and(
        eq(purchaseOrders.id, id),
        eq(purchaseOrders.organizationId, organizationId),
        isNull(suppliers.deletedAt)
      )
    )
    .limit(1);

  return rows[0] ?? null;
}

async function getPurchaseOrderItemsByOrderId(purchaseOrderId: string) {
  return db.query.purchaseOrderItems.findMany({
    where: eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId),
    orderBy: [asc(purchaseOrderItems.createdAt)],
  });
}

async function getPurchaseOrderExpenseRecord(
  organizationId: string,
  purchaseOrderId: string
) {
  return db.query.expenses.findFirst({
    where: and(
      eq(expenses.organizationId, organizationId),
      eq(expenses.categoryId, "stock_in"),
      eq(expenses.referenceId, purchaseOrderId)
    ),
    columns: {
      id: true,
      amount: true,
      dueDate: true,
      completedDate: true,
    },
  });
}

export async function listPurchaseOrdersService(input: ListPurchaseOrdersInput) {
  const {
    organizationId,
    userId,
    page = 1,
    limit = 20,
    search,
    supplierId,
    status,
  } = input;
  const access = await resolveAccess(organizationId, userId, "stock", "view");
  const safePage = Number.isFinite(page) && page > 0 ? page : 1;
  const safeLimit =
    Number.isFinite(limit) && limit > 0 ? Math.min(limit, 100) : 20;
  const offset = (safePage - 1) * safeLimit;

  const conditions = [
    eq(purchaseOrders.organizationId, organizationId),
    isNull(suppliers.deletedAt),
  ];
  if (supplierId) {
    conditions.push(eq(purchaseOrders.supplierId, supplierId));
  }
  if (status) {
    conditions.push(eq(purchaseOrders.status, status));
  }
  if (search?.trim()) {
    const likeQuery = `%${search.trim()}%`;
    const searchCondition = or(
      unaccentIlike(purchaseOrders.purchaseNumber, likeQuery),
      unaccentIlike(suppliers.name, likeQuery),
      unaccentIlike(purchaseOrders.notes, likeQuery)
    );
    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  if (access.scope === "own" && access.userId) {
    conditions.push(eq(purchaseOrders.createdBy, access.userId));
  }

  const [rows, countRows] = await Promise.all([
    db
      .select({
        id: purchaseOrders.id,
        organizationId: purchaseOrders.organizationId,
        supplierId: purchaseOrders.supplierId,
        supplierName: suppliers.name,
        supplierCode: suppliers.code,
        purchaseNumber: purchaseOrders.purchaseNumber,
        status: purchaseOrders.status,
        notes: purchaseOrders.notes,
        totalCost: purchaseOrders.totalCost,
        orderedAt: purchaseOrders.orderedAt,
        receivedAt: purchaseOrders.receivedAt,
        cancelledAt: purchaseOrders.cancelledAt,
        createdBy: purchaseOrders.createdBy,
        createdAt: purchaseOrders.createdAt,
        updatedAt: purchaseOrders.updatedAt,
      })
      .from(purchaseOrders)
      .innerJoin(suppliers, eq(suppliers.id, purchaseOrders.supplierId))
      .where(and(...conditions))
      .orderBy(desc(purchaseOrders.createdAt))
      .limit(safeLimit)
      .offset(offset),
    db
      .select({ total: sql<number>`count(*)` })
      .from(purchaseOrders)
      .innerJoin(suppliers, eq(suppliers.id, purchaseOrders.supplierId))
      .where(and(...conditions)),
  ]);

  const normalizedRows = rows.map((row) => ({
    ...row,
    status: row.status as PurchaseOrderStatus,
    totalCost: Number(row.totalCost),
    orderedAt: toIsoString(row.orderedAt),
    receivedAt: toIsoString(row.receivedAt),
    cancelledAt: toIsoString(row.cancelledAt),
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
  }));
  const data = await attachListAggregates(normalizedRows);
  const total = Number(countRows[0]?.total ?? 0);

  return {
    data,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}

export async function getPurchaseOrderByIdService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  const access = await resolveAccess(organizationId, userId, "stock", "view");
  const header = await getPurchaseOrderHeaderById(organizationId, id);

  if (!header) {
    throw new HttpError(404, "Purchase order not found");
  }

  assertOwnScope(
    access.scope,
    { createdBy: header.createdBy, assignedTo: null },
    { userId: access.userId, memberId: access.memberId },
    "purchase order"
  );

  const [items, expenseRow, payable] = await Promise.all([
    getPurchaseOrderItemsByOrderId(id),
    getPurchaseOrderExpenseRecord(organizationId, id),
    getPayableByPurchaseOrderId(organizationId, id),
  ]);

  const normalizedItems = items.map((item) => {
    const receivedQuantity = Number(item.receivedQuantity ?? 0);
    return {
      ...item,
      quantity: Number(item.quantity),
      receivedQuantity,
      pendingQuantity: getPurchaseOrderItemPendingQuantity({
        quantity: Number(item.quantity),
        receivedQuantity,
      }),
      unitCost: Number(item.unitCost),
      subtotal: Number(item.subtotal),
      createdAt: new Date(item.createdAt).toISOString(),
    };
  });
  const receiptProgress = summarizeReceiptProgress(normalizedItems);

  return {
    ...header,
    status: header.status as PurchaseOrderStatus,
    totalCost: Number(header.totalCost),
    orderedAt: toIsoString(header.orderedAt),
    receivedAt: toIsoString(header.receivedAt),
    cancelledAt: toIsoString(header.cancelledAt),
    createdAt: new Date(header.createdAt).toISOString(),
    updatedAt: new Date(header.updatedAt).toISOString(),
    itemCount: normalizedItems.length,
    ...receiptProgress,
    supplier: {
      id: header.supplierId,
      name: header.supplierName,
      code: header.supplierCode,
      contactPerson: header.supplierContactPerson,
      phone: header.supplierPhone,
      email: header.supplierEmail,
      address: header.supplierAddress,
    },
    items: normalizedItems,
    payable,
    expenseRecord: expenseRow
      ? {
          id: expenseRow.id,
          amount: Number(expenseRow.amount),
          completedDate: toIsoString(expenseRow.completedDate),
        }
      : null,
  };
}

export async function createPurchaseOrderService(input: CreatePurchaseOrderInput) {
  const { organizationId, userId, supplierId, notes, items } = input;
  await resolveAccess(organizationId, userId, "stock", "create");
  await ensureSupplierBelongsOrg(organizationId, supplierId);

  const productIds = [...new Set(items.map((item) => item.productId))];
  const productRows = await db.query.products.findMany({
    where: and(
      eq(products.organizationId, organizationId),
      inArray(products.id, productIds),
      isNull(products.deletedAt)
    ),
    columns: {
      id: true,
      name: true,
      sku: true,
      unit: true,
      supplierRef: true,
      costPrice: true,
    },
  });

  if (productRows.length !== productIds.length) {
    throw new HttpError(
      400,
      "One or more products do not exist in this organization"
    );
  }

  const productById = new Map(productRows.map((product) => [product.id, product]));
  const preparedItems = items.map((item) => {
    const product = productById.get(item.productId);
    if (!product) {
      throw new HttpError(400, "Product does not exist in this organization");
    }

    if (product.supplierRef !== supplierId) {
      throw new HttpError(
        400,
        "Every product in the purchase order must belong to the selected supplier"
      );
    }

    const unitCost = item.unitCost ?? product.costPrice ?? 0;
    const subtotal = item.quantity * unitCost;

    return {
      id: randomUUID(),
      productId: product.id,
      productName: product.name,
      productSku: product.sku ?? null,
      productUnit: product.unit ?? null,
      quantity: item.quantity,
      receivedQuantity: 0,
      unitCost,
      subtotal,
    };
  });

  const totalCost = preparedItems.reduce((sum, item) => sum + item.subtotal, 0);
  const totalQuantity = preparedItems.reduce((sum, item) => sum + item.quantity, 0);
  const purchaseNumber = generatePurchaseNumber();
  const createdAt = new Date();

  const created = await db.transaction(async (tx) => {
    const [purchaseOrder] = await tx
      .insert(purchaseOrders)
      .values({
        id: randomUUID(),
        organizationId,
        supplierId,
        purchaseNumber,
        status: "draft",
        notes: notes ?? null,
        totalCost,
        orderedAt: null,
        createdBy: userId,
        createdAt,
        updatedAt: createdAt,
      })
      .returning();

    await tx.insert(purchaseOrderItems).values(
      preparedItems.map((item) => ({
        ...item,
        purchaseOrderId: purchaseOrder.id,
        createdAt,
      }))
    );

    await createAuditLogTx(tx, {
      organizationId,
      actorUserId: userId,
      action: "purchase_order.created",
      entityType: "purchase_order",
      entityId: purchaseOrder.id,
      afterData: {
        purchaseNumber,
        supplierId,
        itemCount: preparedItems.length,
        totalCost,
      },
      createdAt,
    });

    return purchaseOrder;
  });

  const header = await getPurchaseOrderHeaderById(organizationId, created.id);
  if (!header) {
    throw new HttpError(500, "Failed to load created purchase order");
  }

  return {
    ...header,
    status: header.status as PurchaseOrderStatus,
    totalCost: Number(header.totalCost),
    orderedAt: toIsoString(header.orderedAt),
    receivedAt: toIsoString(header.receivedAt),
    cancelledAt: toIsoString(header.cancelledAt),
    createdAt: new Date(header.createdAt).toISOString(),
    updatedAt: new Date(header.updatedAt).toISOString(),
    itemCount: preparedItems.length,
    totalQuantity,
    totalReceivedQuantity: 0,
    pendingQuantity: totalQuantity,
  };
}

export async function markPurchaseOrderOrderedService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  const access = await resolveAccess(organizationId, userId, "stock", "update");
  const header = await getPurchaseOrderHeaderById(organizationId, id);

  if (!header) {
    throw new HttpError(404, "Purchase order not found");
  }

  assertOwnScope(
    access.scope,
    { createdBy: header.createdBy, assignedTo: null },
    { userId: access.userId, memberId: access.memberId },
    "purchase order"
  );

  if (header.status !== "draft") {
    throw new HttpError(409, "Only draft purchase orders can be marked as ordered");
  }

  const orderedAt = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(purchaseOrders)
      .set({
        status: "ordered",
        orderedAt,
        updatedAt: orderedAt,
      })
      .where(eq(purchaseOrders.id, id));

    await createAuditLogTx(tx, {
      organizationId,
      actorUserId: userId,
      action: "purchase_order.ordered",
      entityType: "purchase_order",
      entityId: id,
      beforeData: {
        status: header.status,
      },
      afterData: {
        status: "ordered",
        orderedAt: orderedAt.toISOString(),
      },
      createdAt: orderedAt,
    });
  });

  return getPurchaseOrderByIdService(organizationId, userId, id);
}

export async function receivePurchaseOrderService(
  organizationId: string,
  userId: string | undefined,
  id: string,
  requestedItems?: ReceivePurchaseOrderItemInput[]
) {
  const access = await resolveAccess(organizationId, userId, "stock", "update");
  const header = await getPurchaseOrderHeaderById(organizationId, id);

  if (!header) {
    throw new HttpError(404, "Purchase order not found");
  }

  assertOwnScope(
    access.scope,
    { createdBy: header.createdBy, assignedTo: null },
    { userId: access.userId, memberId: access.memberId },
    "purchase order"
  );

  if (header.status === "cancelled") {
    throw new HttpError(409, "Cancelled purchase orders cannot be received");
  }

  if (header.status === "received") {
    throw new HttpError(409, "This purchase order has already been fully received");
  }

  const items = await getPurchaseOrderItemsByOrderId(id);
  if (items.length === 0) {
    throw new HttpError(409, "Purchase order does not have any items");
  }

  const receiptProgressBefore = summarizeReceiptProgress(
    items.map((item) => ({
      quantity: Number(item.quantity),
      receivedQuantity: Number(item.receivedQuantity ?? 0),
    }))
  );

  if (receiptProgressBefore.pendingQuantity === 0) {
    throw new HttpError(409, "This purchase order has no remaining quantity to receive");
  }

  const itemById = new Map(items.map((item) => [item.id, item]));
  const receiptLines = (requestedItems?.length
    ? requestedItems.map((input) => {
        const item = itemById.get(input.itemId);
        if (!item) {
          throw new HttpError(400, `Purchase order item ${input.itemId} does not exist`);
        }

        const remainingQuantity = getPurchaseOrderItemPendingQuantity({
          quantity: Number(item.quantity),
          receivedQuantity: Number(item.receivedQuantity ?? 0),
        });

        if (remainingQuantity <= 0) {
          throw new HttpError(
            400,
            `Item ${item.productName} has already been fully received`
          );
        }

        if (input.quantity > remainingQuantity) {
          throw new HttpError(
            400,
            `Receive quantity for ${item.productName} exceeds remaining quantity`
          );
        }

        return {
          item,
          receiveQuantity: input.quantity,
        };
      })
    : items
        .map((item) => {
          const remainingQuantity = getPurchaseOrderItemPendingQuantity({
            quantity: Number(item.quantity),
            receivedQuantity: Number(item.receivedQuantity ?? 0),
          });

          return {
            item,
            receiveQuantity: remainingQuantity,
          };
        })
        .filter((line) => line.receiveQuantity > 0))
    .filter((line) => line.receiveQuantity > 0);

  if (receiptLines.length === 0) {
    throw new HttpError(400, "Please provide at least one item quantity to receive");
  }

  const receivedAt = new Date();
  const receiptQuantity = receiptLines.reduce(
    (sum, line) => sum + line.receiveQuantity,
    0
  );
  const receiptCost = receiptLines.reduce(
    (sum, line) => sum + line.receiveQuantity * Number(line.item.unitCost),
    0
  );
  const totalReceivedQuantityAfter =
    receiptProgressBefore.totalReceivedQuantity + receiptQuantity;
  const nextStatus: PurchaseOrderStatus =
    totalReceivedQuantityAfter >= receiptProgressBefore.totalQuantity
      ? "received"
      : "partially_received";
  const orderedAt = header.orderedAt ?? receivedAt;

  await db.transaction(async (tx) => {
    await createStockTransactionsTx(
      tx,
      receiptLines.map((line) => ({
        organizationId,
        userId,
        productId: line.item.productId,
        supplierId: header.supplierId,
        type: "in" as const,
        quantity: line.receiveQuantity,
        referenceType: "purchase_order",
        referenceId: id,
        notes: `Nhap tu phieu ${header.purchaseNumber}`,
        createdAt: receivedAt,
      }))
    );

    for (const line of receiptLines) {
      await tx
        .update(purchaseOrderItems)
        .set({
          receivedQuantity:
            sql`${purchaseOrderItems.receivedQuantity} + ${line.receiveQuantity}`,
        })
        .where(eq(purchaseOrderItems.id, line.item.id));
    }

    if (receiptCost > 0) {
      const existingExpense = await tx.query.expenses.findFirst({
        where: and(
          eq(expenses.organizationId, organizationId),
          eq(expenses.categoryId, "stock_in"),
          eq(expenses.referenceId, id)
        ),
        columns: {
          id: true,
          amount: true,
          dueDate: true,
        },
      });

      if (existingExpense) {
        await tx
          .update(expenses)
          .set({
            amount: Number(existingExpense.amount) + receiptCost,
            completedDate: nextStatus === "received" ? receivedAt : null,
            updatedAt: receivedAt,
          })
          .where(eq(expenses.id, existingExpense.id));
      } else {
        await tx.insert(expenses).values({
          id: randomUUID(),
          organizationId,
          name: `Nhap hang: ${header.purchaseNumber}`,
          categoryId: "stock_in",
          referenceId: id,
          amount: receiptCost,
          dueDate: receivedAt,
          completedDate: nextStatus === "received" ? receivedAt : null,
          notes: header.notes ?? `Nhap tu phieu ${header.purchaseNumber}`,
          createdBy: userId,
          createdAt: receivedAt,
          updatedAt: receivedAt,
        });
      }
    }

    await tx
      .update(purchaseOrders)
      .set({
        status: nextStatus,
        orderedAt,
        receivedAt: nextStatus === "received" ? receivedAt : null,
        updatedAt: receivedAt,
      })
      .where(eq(purchaseOrders.id, id));

    await syncPayableForPurchaseOrderTx(tx, {
      organizationId,
      purchaseOrderId: id,
      userId: access.userId,
      now: receivedAt,
    });

    await createAuditLogTx(tx, {
      organizationId,
      actorUserId: userId,
      action:
        nextStatus === "received"
          ? "purchase_order.received"
          : "purchase_order.partially_received",
      entityType: "purchase_order",
      entityId: id,
      beforeData: {
        status: header.status,
        totalReceivedQuantity: receiptProgressBefore.totalReceivedQuantity,
      },
      afterData: {
        status: nextStatus,
        orderedAt: orderedAt.toISOString(),
        receivedAt: nextStatus === "received" ? receivedAt.toISOString() : null,
        receiptQuantity,
        receiptCost,
        totalReceivedQuantity: totalReceivedQuantityAfter,
      },
      createdAt: receivedAt,
    });
  });

  await safeRefreshOrderDailyMetrics({
    organizationId,
    date: receivedAt,
  });

  await invalidateStockCatalogCaches(organizationId);
  return getPurchaseOrderByIdService(organizationId, userId, id);
}

export async function cancelPurchaseOrderService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  const access = await resolveAccess(organizationId, userId, "stock", "update");
  const header = await getPurchaseOrderHeaderById(organizationId, id);

  if (!header) {
    throw new HttpError(404, "Purchase order not found");
  }

  assertOwnScope(
    access.scope,
    { createdBy: header.createdBy, assignedTo: null },
    { userId: access.userId, memberId: access.memberId },
    "purchase order"
  );

  if (!["draft", "ordered"].includes(header.status)) {
    throw new HttpError(
      409,
      "Only draft or ordered purchase orders can be cancelled"
    );
  }

  const cancelledAt = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(purchaseOrders)
      .set({
        status: "cancelled",
        cancelledAt,
        updatedAt: cancelledAt,
      })
      .where(eq(purchaseOrders.id, id));

    await syncPayableForPurchaseOrderTx(tx, {
      organizationId,
      purchaseOrderId: id,
      userId: access.userId,
      now: cancelledAt,
    });

    await createAuditLogTx(tx, {
      organizationId,
      actorUserId: userId,
      action: "purchase_order.cancelled",
      entityType: "purchase_order",
      entityId: id,
      beforeData: {
        status: header.status,
      },
      afterData: {
        status: "cancelled",
        cancelledAt: cancelledAt.toISOString(),
      },
      createdAt: cancelledAt,
    });
  });

  return getPurchaseOrderByIdService(organizationId, userId, id);
}

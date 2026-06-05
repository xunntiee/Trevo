import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "../../db";
import { products, stockTransactions } from "../../db/schema";
import { resolveAccess } from "../../lib/access-control";
import { createAuditLogTx } from "../../lib/audit-log";
import { HttpError } from "../../lib/http-error";
import { getAvailableStock } from "../../lib/stock-reservation";
import { ensureSupplierBelongsOrg } from "../supplier/supplier.service";
import {
  createStockTransactionTx,
} from "./stock.shared";

type StockTransactionType = "in" | "out" | "adjustment";

type CreateStockTransactionInput = {
  organizationId: string;
  userId?: string;
  productId: string;
  supplierId?: string;
  type: StockTransactionType;
  quantity: number;
  referenceType?: string;
  referenceId?: string;
  notes?: string;
};

type ListStockTransactionsInput = {
  organizationId: string;
  userId?: string;
  productId?: string;
  supplierId?: string;
  page?: number;
  limit?: number;
};

export async function getStockQuantitiesService(
  organizationId: string,
  userId: string | undefined,
  productIds?: string[]
) {
  await resolveAccess(organizationId, userId, "stock", "view");
  const activeProducts = await db.query.products.findMany({
    where: and(eq(products.organizationId, organizationId), isNull(products.deletedAt)),
    columns: {
      id: true,
      currentStock: true,
    },
  });

  const quantities: Record<string, number> = {};

  if (!productIds || productIds.length === 0) {
    const availableMap = await getAvailableStock(
      db,
      organizationId,
      activeProducts.map((product) => product.id)
    );

    for (const product of activeProducts) {
      quantities[product.id] = availableMap.get(product.id) ?? product.currentStock;
    }

    return { quantities };
  }

  const allowedIds = new Set(activeProducts.map((product) => product.id));
  const requestedProductIds = productIds.filter((productId) => allowedIds.has(productId));
  const stockByProductId = await getAvailableStock(
    db,
    organizationId,
    requestedProductIds
  );

  for (const productId of productIds) {
    quantities[productId] = stockByProductId.get(productId) ?? 0;
  }

  return { quantities };
}

export async function createStockTransactionService(
  input: CreateStockTransactionInput
) {
  const {
    organizationId,
    userId,
    productId,
    supplierId,
    type,
    quantity,
    referenceType,
    referenceId,
    notes,
  } = input;
  await resolveAccess(organizationId, userId, "stock", "create");

  const product = await db.query.products.findFirst({
    where: and(
      eq(products.id, productId),
      eq(products.organizationId, organizationId),
      isNull(products.deletedAt)
    ),
    columns: { id: true },
  });

  if (!product) {
    throw new HttpError(404, "Product not found");
  }

  const normalizedSupplierId =
    type === "in" && supplierId?.trim() ? supplierId.trim() : undefined;

  if (type === "in" && !normalizedSupplierId) {
    throw new HttpError(400, "Supplier is required for stock-in transactions");
  }

  if (normalizedSupplierId) {
    await ensureSupplierBelongsOrg(organizationId, normalizedSupplierId);
  }

  const created = await db.transaction(async (tx) => {
    const result = await createStockTransactionTx(tx, {
      organizationId,
      userId,
      productId,
      supplierId: normalizedSupplierId,
      type,
      quantity,
      referenceType,
      referenceId,
      notes,
    });

    if ((referenceType ?? "manual") === "manual") {
      await createAuditLogTx(tx, {
        organizationId,
        actorUserId: userId,
        action: "stock.manual_adjustment",
        entityType: "stock_transaction",
        entityId: result.transaction.id,
        beforeData: {
          productId,
          currentStock: result.previousStock,
        },
        afterData: {
          productId,
          currentStock: result.currentStock,
          supplierId: normalizedSupplierId ?? null,
          quantityDelta: result.transaction.quantity,
          type,
          notes: notes ?? null,
        },
      });
    }

    return result.transaction;
  });

  return created;
}

export async function listStockTransactionsService(input: ListStockTransactionsInput) {
  const { organizationId, userId, productId, supplierId, page = 1, limit = 20 } = input;
  await resolveAccess(organizationId, userId, "stock", "view");
  const safePage = Number.isFinite(page) && page > 0 ? page : 1;
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, 100) : 20;
  const offset = (safePage - 1) * safeLimit;

  const conditions = [eq(stockTransactions.organizationId, organizationId)];
  if (productId) {
    conditions.push(eq(stockTransactions.productId, productId));
  }
  if (supplierId) {
    conditions.push(eq(stockTransactions.supplierId, supplierId));
  }

  const data = await db
    .select()
    .from(stockTransactions)
    .where(and(...conditions))
    .orderBy(desc(stockTransactions.createdAt))
    .limit(safeLimit)
    .offset(offset);

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)` })
    .from(stockTransactions)
    .where(and(...conditions));

  return {
    data,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total: Number(total),
      totalPages: Math.ceil(Number(total) / safeLimit),
    },
  };
}

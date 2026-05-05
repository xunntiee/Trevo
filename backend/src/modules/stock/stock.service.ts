import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "../../db";
import { products, stockTransactions } from "../../db/schema";
import { resolveAccess } from "../../lib/access-control";
import { HttpError } from "../../lib/http-error";

type StockTransactionType = "in" | "out" | "adjustment";

type CreateStockTransactionInput = {
  organizationId: string;
  userId?: string;
  productId: string;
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
  page?: number;
  limit?: number;
};

function normalizeQuantity(type: StockTransactionType, quantity: number) {
  if (quantity === 0) {
    throw new HttpError(400, "Quantity must not be zero");
  }

  if (type === "out") {
    return -Math.abs(quantity);
  }

  if (type === "in") {
    return Math.abs(quantity);
  }

  return quantity;
}

export async function getStockQuantitiesService(
  organizationId: string,
  userId: string | undefined,
  productIds?: string[]
) {
  await resolveAccess(organizationId, userId, "stock", "view");
  const activeProducts = await db.query.products.findMany({
    where: and(eq(products.organizationId, organizationId), isNull(products.deletedAt)),
    columns: { id: true },
  });

  const allIds = activeProducts.map((item) => item.id);
  const targetIds =
    productIds && productIds.length > 0
      ? allIds.filter((id) => productIds.includes(id))
      : allIds;

  if (targetIds.length === 0) {
    return { quantities: {} as Record<string, number> };
  }

  const rows = await db
    .select({
      productId: stockTransactions.productId,
      quantity: sql<number>`COALESCE(SUM(${stockTransactions.quantity}), 0)`,
    })
    .from(stockTransactions)
    .where(
      and(
        eq(stockTransactions.organizationId, organizationId),
        inArray(stockTransactions.productId, targetIds)
      )
    )
    .groupBy(stockTransactions.productId);

  const quantities: Record<string, number> = {};
  for (const id of targetIds) {
    quantities[id] = 0;
  }
  for (const row of rows) {
    quantities[row.productId] = Number(row.quantity);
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

  const normalizedQuantity = normalizeQuantity(type, quantity);
  const [created] = await db
    .insert(stockTransactions)
    .values({
      id: randomUUID(),
      organizationId,
      productId,
      type,
      quantity: normalizedQuantity,
      referenceType: referenceType || "manual",
      referenceId,
      notes,
      createdBy: userId,
    })
    .returning();

  return created;
}

export async function listStockTransactionsService(input: ListStockTransactionsInput) {
  const { organizationId, userId, productId, page = 1, limit = 20 } = input;
  await resolveAccess(organizationId, userId, "stock", "view");
  const safePage = Number.isFinite(page) && page > 0 ? page : 1;
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, 100) : 20;
  const offset = (safePage - 1) * safeLimit;

  const conditions = [eq(stockTransactions.organizationId, organizationId)];
  if (productId) {
    conditions.push(eq(stockTransactions.productId, productId));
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

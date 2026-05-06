import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../db";
import { products, stockTransactions } from "../../db/schema";
import { HttpError } from "../../lib/http-error";

type StockTransactionType = "in" | "out" | "adjustment";

type DbLike = Pick<typeof db, "insert" | "update" | "query">;

type CreateStockTransactionTxInput = {
  organizationId: string;
  userId?: string;
  productId: string;
  type: StockTransactionType;
  quantity: number;
  referenceType?: string;
  referenceId?: string;
  notes?: string;
  createdAt?: Date;
};

export function normalizeStockQuantity(
  type: StockTransactionType,
  quantity: number
) {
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

export async function getCurrentStockByProductIds(
  organizationId: string,
  productIds: string[],
  querySource: Pick<typeof db, "query"> = db
) {
  if (!productIds.length) {
    return new Map<string, number>();
  }

  const rows = await querySource.query.products.findMany({
    where: and(
      eq(products.organizationId, organizationId),
      inArray(products.id, productIds)
    ),
    columns: {
      id: true,
      currentStock: true,
    },
  });

  return new Map(rows.map((row) => [row.id, row.currentStock]));
}

export async function createStockTransactionTx(
  tx: DbLike,
  input: CreateStockTransactionTxInput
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
    createdAt = new Date(),
  } = input;

  const product = await tx.query.products.findFirst({
    where: and(eq(products.id, productId), eq(products.organizationId, organizationId)),
    columns: {
      id: true,
      currentStock: true,
    },
  });

  if (!product) {
    throw new HttpError(404, "Product not found");
  }

  const normalizedQuantity = normalizeStockQuantity(type, quantity);

  const [created] = await tx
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
      createdAt,
    })
    .returning();

  const [updatedProduct] = await tx
    .update(products)
    .set({
      currentStock: sql`${products.currentStock} + ${normalizedQuantity}`,
      updatedAt: createdAt,
    })
    .where(and(eq(products.id, productId), eq(products.organizationId, organizationId)))
    .returning({
      id: products.id,
      currentStock: products.currentStock,
    });

  if (!updatedProduct) {
    throw new HttpError(404, "Product not found during stock update");
  }

  return {
    transaction: created,
    previousStock: product.currentStock,
    currentStock: updatedProduct.currentStock,
  };
}

export async function createStockTransactionsTx(
  tx: DbLike,
  inputs: CreateStockTransactionTxInput[]
) {
  const createdRows = [];

  for (const input of inputs) {
    createdRows.push(await createStockTransactionTx(tx, input));
  }

  return createdRows;
}

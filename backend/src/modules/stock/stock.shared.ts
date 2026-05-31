import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../db";
import { products, stockTransactions } from "../../db/schema";
import { HttpError } from "../../lib/http-error";

type StockTransactionType = "in" | "out" | "adjustment";

type DbLike = Pick<typeof db, "insert" | "update" | "query">;
type QueryLike = Pick<typeof db, "query">;

type CreateStockTransactionTxInput = {
  organizationId: string;
  userId?: string;
  productId: string;
  supplierId?: string;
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
  querySource: QueryLike = db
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

export async function getReferenceStockMovementState(
  organizationId: string,
  referenceType: string,
  referenceId: string,
  querySource: QueryLike = db
) {
  const rows = await querySource.query.stockTransactions.findMany({
    where: and(
      eq(stockTransactions.organizationId, organizationId),
      eq(stockTransactions.referenceType, referenceType),
      eq(stockTransactions.referenceId, referenceId)
    ),
    columns: {
      type: true,
    },
  });

  return {
    hasOutbound: rows.some((row) => row.type === "out"),
    hasInbound: rows.some((row) => row.type === "in"),
  };
}

export async function createStockTransactionTx(
  tx: DbLike,
  input: CreateStockTransactionTxInput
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
    createdAt = new Date(),
  } = input;

  const normalizedQuantity = normalizeStockQuantity(type, quantity);
  const [updatedProduct] = await tx
    .update(products)
    .set({
      currentStock: sql`${products.currentStock} + ${normalizedQuantity}`,
      updatedAt: createdAt,
    })
    .where(
      normalizedQuantity < 0
        ? and(
            eq(products.id, productId),
            eq(products.organizationId, organizationId),
            sql`${products.currentStock} >= ${Math.abs(normalizedQuantity)}`
          )
        : and(eq(products.id, productId), eq(products.organizationId, organizationId))
    )
    .returning({
      id: products.id,
      currentStock: products.currentStock,
    });

  if (!updatedProduct) {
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

    if (normalizedQuantity < 0) {
      throw new HttpError(
        409,
        `Insufficient stock for product ${productId}: need ${Math.abs(normalizedQuantity)}, available ${product.currentStock}`
      );
    }

    throw new HttpError(409, "Stock update failed");
  }

  const [created] = await tx
    .insert(stockTransactions)
    .values({
      id: randomUUID(),
      organizationId,
      productId,
      supplierId: supplierId ?? null,
      type,
      quantity: normalizedQuantity,
      referenceType: referenceType || "manual",
      referenceId,
      notes,
      createdBy: userId,
      createdAt,
    })
    .returning();

  return {
    transaction: created,
    previousStock: updatedProduct.currentStock - normalizedQuantity,
    currentStock: updatedProduct.currentStock,
  };
}

export async function createStockTransactionsTx(
  tx: DbLike,
  inputs: CreateStockTransactionTxInput[]
) {
  const createdRows = [];
  const orderedInputs = [...inputs].sort((left, right) =>
    left.productId.localeCompare(right.productId)
  );

  for (const input of orderedInputs) {
    createdRows.push(await createStockTransactionTx(tx, input));
  }

  return createdRows;
}

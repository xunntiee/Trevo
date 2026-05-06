import { randomUUID } from "node:crypto";
import { and, eq, ilike, isNull, ne, or } from "drizzle-orm";
import { db } from "../../db";
import { categories, products } from "../../db/schema";
import { resolveAccess } from "../../lib/access-control";
import { createAuditLogTx } from "../../lib/audit-log";
import { HttpError } from "../../lib/http-error";

type ListProductsInput = {
  organizationId: string;
  userId?: string;
  search?: string;
  categoryId?: string;
  includeInactive?: boolean;
};

type CreateProductInput = {
  organizationId: string;
  userId?: string;
  categoryId?: string;
  name: string;
  sku?: string;
  barcode?: string;
  salePrice: number;
  costPrice: number;
  unit?: string;
  isActive?: boolean;
};

type UpdateProductInput = {
  organizationId: string;
  userId?: string;
  id: string;
  categoryId?: string | null;
  name?: string;
  sku?: string | null;
  barcode?: string | null;
  salePrice?: number;
  costPrice?: number;
  unit?: string | null;
  isActive?: boolean;
};

async function ensureCategoryBelongsOrg(categoryId: string, organizationId: string) {
  const category = await db.query.categories.findFirst({
    where: and(
      eq(categories.id, categoryId),
      eq(categories.organizationId, organizationId)
    ),
  });

  if (!category) {
    throw new HttpError(400, "Category does not exist in this organization");
  }
}

async function ensureUniqueSku(
  organizationId: string,
  sku: string | null | undefined,
  excludeProductId?: string
) {
  const normalizedSku = sku?.trim();
  if (!normalizedSku) {
    return;
  }

  const existing = await db.query.products.findFirst({
    where: and(
      eq(products.organizationId, organizationId),
      eq(products.sku, normalizedSku),
      isNull(products.deletedAt),
      excludeProductId ? ne(products.id, excludeProductId) : undefined
    ),
    columns: { id: true },
  });

  if (existing) {
    throw new HttpError(409, "SKU already exists in this organization");
  }
}

export async function listProductsService(input: ListProductsInput) {
  const { organizationId, userId, search, categoryId, includeInactive } = input;
  await resolveAccess(organizationId, userId, "product", "view");
  const conditions = [eq(products.organizationId, organizationId), isNull(products.deletedAt)];

  if (!includeInactive) {
    conditions.push(eq(products.isActive, true));
  }

  if (categoryId) {
    conditions.push(eq(products.categoryId, categoryId));
  }

  if (search) {
    const likeQuery = `%${search}%`;
    const searchCondition = or(
      ilike(products.name, likeQuery),
      ilike(products.sku, likeQuery),
      ilike(products.barcode, likeQuery)
    );
    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  return db.query.products.findMany({
    where: and(...conditions),
    orderBy: (table, { desc }) => [desc(table.createdAt)],
  });
}

export async function getProductByIdService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  await resolveAccess(organizationId, userId, "product", "view");
  const product = await db.query.products.findFirst({
    where: and(
      eq(products.id, id),
      eq(products.organizationId, organizationId),
      isNull(products.deletedAt)
    ),
  });

  if (!product) {
    throw new HttpError(404, "Product not found");
  }

  return product;
}

export async function createProductService(input: CreateProductInput) {
  const {
    organizationId,
    userId,
    categoryId,
    name,
    sku,
    barcode,
    salePrice,
    costPrice,
    unit,
    isActive,
  } = input;
  await resolveAccess(organizationId, userId, "product", "create");

  if (categoryId) {
    await ensureCategoryBelongsOrg(categoryId, organizationId);
  }
  await ensureUniqueSku(organizationId, sku);

  const [created] = await db
    .insert(products)
    .values({
      id: randomUUID(),
      organizationId,
      categoryId,
      name,
      sku,
      barcode,
      salePrice,
      costPrice,
      currentStock: 0,
      unit,
      isActive: isActive ?? true,
      createdBy: userId,
      updatedAt: new Date(),
    })
    .returning();

  return created;
}

export async function updateProductService(input: UpdateProductInput) {
  const { organizationId, userId, id, categoryId } = input;
  await resolveAccess(organizationId, userId, "product", "update");

  const existing = await db.query.products.findFirst({
    where: and(
      eq(products.id, id),
      eq(products.organizationId, organizationId),
      isNull(products.deletedAt)
    ),
  });

  if (!existing) {
    throw new HttpError(404, "Product not found");
  }

  if (categoryId) {
    await ensureCategoryBelongsOrg(categoryId, organizationId);
  }
  await ensureUniqueSku(
    organizationId,
    input.sku === undefined ? existing.sku : input.sku,
    existing.id
  );

  const nextState = {
    categoryId: categoryId === undefined ? existing.categoryId : categoryId,
    name: input.name ?? existing.name,
    sku: input.sku === undefined ? existing.sku : input.sku,
    barcode: input.barcode === undefined ? existing.barcode : input.barcode,
    salePrice: input.salePrice ?? existing.salePrice,
    costPrice: input.costPrice ?? existing.costPrice,
    unit: input.unit === undefined ? existing.unit : input.unit,
    isActive: input.isActive ?? existing.isActive,
  };

  const updatedAt = new Date();
  const [updated] = await db.transaction(async (tx) => {
    const [nextProduct] = await tx
      .update(products)
      .set({
        ...nextState,
        updatedAt,
      })
      .where(and(eq(products.id, id), eq(products.organizationId, organizationId)))
      .returning();

    const priceChanged =
      nextState.salePrice !== existing.salePrice ||
      nextState.costPrice !== existing.costPrice;
    const activeChanged = nextState.isActive !== existing.isActive;

    if (priceChanged) {
      await createAuditLogTx(tx, {
        organizationId,
        actorUserId: userId,
        action: "product.price_changed",
        entityType: "product",
        entityId: existing.id,
        beforeData: {
          salePrice: existing.salePrice,
          costPrice: existing.costPrice,
        },
        afterData: {
          salePrice: nextState.salePrice,
          costPrice: nextState.costPrice,
        },
        createdAt: updatedAt,
      });
    }

    if (activeChanged) {
      await createAuditLogTx(tx, {
        organizationId,
        actorUserId: userId,
        action: "product.activation_changed",
        entityType: "product",
        entityId: existing.id,
        beforeData: {
          isActive: existing.isActive,
        },
        afterData: {
          isActive: nextState.isActive,
        },
        createdAt: updatedAt,
      });
    }

    return [nextProduct];
  });

  return updated;
}

export async function deleteProductService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  await resolveAccess(organizationId, userId, "product", "delete");
  const [deleted] = await db
    .update(products)
    .set({
      deletedAt: new Date(),
      isActive: false,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(products.id, id),
        eq(products.organizationId, organizationId),
        isNull(products.deletedAt)
      )
    )
    .returning();

  if (!deleted) {
    throw new HttpError(404, "Product not found");
  }

  return { deleted: true };
}

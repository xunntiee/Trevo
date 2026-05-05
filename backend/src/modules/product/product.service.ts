import { randomUUID } from "node:crypto";
import { and, eq, ilike, isNull } from "drizzle-orm";
import { db } from "../../db";
import { categories, products } from "../../db/schema";
import { resolveAccess } from "../../lib/access-control";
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

export async function listProductsService(input: ListProductsInput) {
  const { organizationId, userId, search, categoryId, includeInactive } = input;
  await resolveAccess(organizationId, userId, "product", "view");
  const conditions = [eq(products.organizationId, organizationId)];

  if (!includeInactive) {
    conditions.push(eq(products.isActive, true));
    conditions.push(isNull(products.deletedAt));
  }

  if (categoryId) {
    conditions.push(eq(products.categoryId, categoryId));
  }

  if (search) {
    conditions.push(ilike(products.name, `%${search}%`));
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

  const [updated] = await db
    .update(products)
    .set({
      categoryId: categoryId === undefined ? existing.categoryId : categoryId,
      name: input.name ?? existing.name,
      sku: input.sku === undefined ? existing.sku : input.sku,
      barcode: input.barcode === undefined ? existing.barcode : input.barcode,
      salePrice: input.salePrice ?? existing.salePrice,
      costPrice: input.costPrice ?? existing.costPrice,
      unit: input.unit === undefined ? existing.unit : input.unit,
      isActive: input.isActive ?? existing.isActive,
      updatedAt: new Date(),
    })
    .where(and(eq(products.id, id), eq(products.organizationId, organizationId)))
    .returning();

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

  return { success: true };
}

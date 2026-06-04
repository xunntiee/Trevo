import { randomUUID } from "node:crypto";
import { and, eq, ilike, isNull, ne, or, sql } from "drizzle-orm";
import { db } from "../../db";
import { categories, products } from "../../db/schema";
import { resolveAccess } from "../../lib/access-control";
import { createAuditLogTx } from "../../lib/audit-log";
import { HttpError } from "../../lib/http-error";
import { unaccentIlike } from "../../lib/sql-helpers";
import { ensureSupplierBelongsOrg } from "../supplier/supplier.service";

type ListProductsInput = {
  organizationId: string;
  userId?: string;
  search?: string;
  categoryId?: string;
  includeInactive?: boolean;
  page?: number;
  limit?: number;
};

type CreateProductInput = {
  organizationId: string;
  userId?: string;
  categoryId?: string;
  name: string;
  sku?: string;
  barcode?: string;
  shortDescription?: string;
  description?: string;
  internalNote?: string;
  brand?: string;
  supplierRef?: string;
  salePrice: number;
  listPrice?: number;
  currentSellingPrice?: number;
  compareAtPrice?: number;
  promoPrice?: number;
  promoStartAt?: string;
  promoEndAt?: string;
  costPrice: number;
  unit?: string;
  imageUrl?: string;
  minOrderQty?: number;
  maxOrderQty?: number;
  orderQtyStep?: number;
  packSize?: number;
  caseSize?: number;
  reorderPoint?: number;
  lowStockThreshold?: number;
  safetyStock?: number;
  taxCode?: string;
  isPublic?: boolean;
  isFeatured?: boolean;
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
  shortDescription?: string | null;
  description?: string | null;
  internalNote?: string | null;
  brand?: string | null;
  supplierRef?: string | null;
  salePrice?: number;
  listPrice?: number | null;
  currentSellingPrice?: number | null;
  compareAtPrice?: number | null;
  promoPrice?: number | null;
  promoStartAt?: string | null;
  promoEndAt?: string | null;
  costPrice?: number;
  unit?: string | null;
  imageUrl?: string | null;
  minOrderQty?: number | null;
  maxOrderQty?: number | null;
  orderQtyStep?: number | null;
  packSize?: number | null;
  caseSize?: number | null;
  reorderPoint?: number | null;
  lowStockThreshold?: number | null;
  safetyStock?: number | null;
  taxCode?: string | null;
  isPublic?: boolean;
  isFeatured?: boolean;
  isActive?: boolean;
};

function toDate(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  return new Date(value);
}

type NormalizePricingInput = {
  salePrice?: number | null;
  listPrice?: number | null;
  currentSellingPrice?: number | null;
  compareAtPrice?: number | null;
  promoPrice?: number | null;
};

function normalizePricingState(input: NormalizePricingInput) {
  const fallbackPrice = input.salePrice ?? input.currentSellingPrice ?? input.listPrice ?? 0;
  const currentSellingPrice = input.currentSellingPrice ?? fallbackPrice;
  const salePrice = currentSellingPrice;
  const listPrice = input.listPrice ?? currentSellingPrice;

  return {
    salePrice,
    currentSellingPrice,
    listPrice,
    compareAtPrice: input.compareAtPrice ?? null,
    promoPrice: input.promoPrice ?? null,
  };
}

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
  const { organizationId, userId, search, categoryId, includeInactive, page = 1, limit = 20 } = input;
  await resolveAccess(organizationId, userId, "product", "view");
  const conditions = [eq(products.organizationId, organizationId), isNull(products.deletedAt)];
  const safePage = Number.isFinite(page) && page > 0 ? page : 1;
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, 100) : 20;
  const offset = (safePage - 1) * safeLimit;

  if (!includeInactive) {
    conditions.push(eq(products.isActive, true));
  }

  if (categoryId) {
    conditions.push(eq(products.categoryId, categoryId));
  }

  if (search) {
    const likeQuery = `%${search}%`;
    const searchCondition = or(
      unaccentIlike(products.name, likeQuery),
      unaccentIlike(products.sku, likeQuery),
      unaccentIlike(products.barcode, likeQuery),
      unaccentIlike(products.brand, likeQuery)
    );
    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  const [data, countRows] = await Promise.all([
    db.query.products.findMany({
      where: and(...conditions),
      orderBy: (table, { desc }) => [desc(table.createdAt)],
      limit: safeLimit,
      offset,
    }),
    db
      .select({ total: sql<number>`count(*)` })
      .from(products)
      .where(and(...conditions)),
  ]);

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
    shortDescription,
    description,
    internalNote,
    brand,
    supplierRef,
    salePrice,
    listPrice,
    currentSellingPrice,
    compareAtPrice,
    promoPrice,
    promoStartAt,
    promoEndAt,
    costPrice,
    unit,
    imageUrl,
    minOrderQty,
    maxOrderQty,
    orderQtyStep,
    packSize,
    caseSize,
    reorderPoint,
    lowStockThreshold,
    safetyStock,
    taxCode,
    isPublic,
    isFeatured,
    isActive,
  } = input;
  await resolveAccess(organizationId, userId, "product", "create");

  if (categoryId) {
    await ensureCategoryBelongsOrg(categoryId, organizationId);
  }
  if (supplierRef) {
    await ensureSupplierBelongsOrg(organizationId, supplierRef);
  }
  await ensureUniqueSku(organizationId, sku);
  const pricing = normalizePricingState({
    salePrice,
    listPrice,
    currentSellingPrice,
    compareAtPrice,
    promoPrice,
  });

  const [created] = await db
    .insert(products)
    .values({
      id: randomUUID(),
      organizationId,
      categoryId,
      name,
      sku,
      barcode,
      shortDescription,
      description,
      internalNote,
      brand,
      supplierRef,
      salePrice: pricing.salePrice,
      listPrice: pricing.listPrice,
      currentSellingPrice: pricing.currentSellingPrice,
      compareAtPrice: pricing.compareAtPrice,
      promoPrice: pricing.promoPrice,
      promoStartAt: toDate(promoStartAt),
      promoEndAt: toDate(promoEndAt),
      costPrice,
      currentStock: 0,
      unit,
      imageUrl,
      minOrderQty: minOrderQty ?? 1,
      maxOrderQty: maxOrderQty ?? null,
      orderQtyStep: orderQtyStep ?? 1,
      packSize: packSize ?? null,
      caseSize: caseSize ?? null,
      reorderPoint: reorderPoint ?? null,
      lowStockThreshold: lowStockThreshold ?? null,
      safetyStock: safetyStock ?? null,
      taxCode,
      isPublic: isPublic ?? true,
      isFeatured: isFeatured ?? false,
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
  if (input.supplierRef) {
    await ensureSupplierBelongsOrg(organizationId, input.supplierRef);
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
    shortDescription:
      input.shortDescription === undefined
        ? existing.shortDescription
        : input.shortDescription,
    description: input.description === undefined ? existing.description : input.description,
    internalNote:
      input.internalNote === undefined ? existing.internalNote : input.internalNote,
    brand: input.brand === undefined ? existing.brand : input.brand,
    supplierRef:
      input.supplierRef === undefined ? existing.supplierRef : input.supplierRef,
    costPrice: input.costPrice ?? existing.costPrice,
    unit: input.unit === undefined ? existing.unit : input.unit,
    imageUrl: input.imageUrl === undefined ? existing.imageUrl : input.imageUrl,
    minOrderQty:
      input.minOrderQty === undefined
        ? existing.minOrderQty
        : (input.minOrderQty ?? 1),
    maxOrderQty:
      input.maxOrderQty === undefined ? existing.maxOrderQty : input.maxOrderQty,
    orderQtyStep:
      input.orderQtyStep === undefined
        ? existing.orderQtyStep
        : (input.orderQtyStep ?? 1),
    packSize: input.packSize === undefined ? existing.packSize : input.packSize,
    caseSize: input.caseSize === undefined ? existing.caseSize : input.caseSize,
    reorderPoint:
      input.reorderPoint === undefined ? existing.reorderPoint : input.reorderPoint,
    lowStockThreshold:
      input.lowStockThreshold === undefined
        ? existing.lowStockThreshold
        : input.lowStockThreshold,
    safetyStock:
      input.safetyStock === undefined ? existing.safetyStock : input.safetyStock,
    taxCode: input.taxCode === undefined ? existing.taxCode : input.taxCode,
    isPublic: input.isPublic ?? existing.isPublic,
    isFeatured: input.isFeatured ?? existing.isFeatured,
    isActive: input.isActive ?? existing.isActive,
  };
  const pricing = normalizePricingState({
    salePrice:
      input.salePrice ??
      input.currentSellingPrice ??
      existing.currentSellingPrice ??
      existing.salePrice,
    listPrice:
      input.listPrice === undefined ? existing.listPrice : (input.listPrice ?? undefined),
    currentSellingPrice:
      input.currentSellingPrice === undefined
        ? existing.currentSellingPrice
        : (input.currentSellingPrice ?? undefined),
    compareAtPrice:
      input.compareAtPrice === undefined
        ? existing.compareAtPrice
        : (input.compareAtPrice ?? undefined),
    promoPrice:
      input.promoPrice === undefined ? existing.promoPrice : (input.promoPrice ?? undefined),
  });

  const updatedAt = new Date();
  const [updated] = await db.transaction(async (tx) => {
    const [nextProduct] = await tx
      .update(products)
      .set({
        ...nextState,
        salePrice: pricing.salePrice,
        listPrice: pricing.listPrice,
        currentSellingPrice: pricing.currentSellingPrice,
        compareAtPrice: pricing.compareAtPrice,
        promoPrice: pricing.promoPrice,
        promoStartAt:
          input.promoStartAt === undefined
            ? existing.promoStartAt
            : toDate(input.promoStartAt),
        promoEndAt:
          input.promoEndAt === undefined ? existing.promoEndAt : toDate(input.promoEndAt),
        updatedAt,
      })
      .where(and(eq(products.id, id), eq(products.organizationId, organizationId)))
      .returning();

    const priceChanged =
      pricing.salePrice !== existing.salePrice ||
      pricing.listPrice !== existing.listPrice ||
      pricing.currentSellingPrice !== existing.currentSellingPrice ||
      pricing.promoPrice !== existing.promoPrice ||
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
          listPrice: existing.listPrice,
          currentSellingPrice: existing.currentSellingPrice,
          promoPrice: existing.promoPrice,
          costPrice: existing.costPrice,
        },
        afterData: {
          salePrice: pricing.salePrice,
          listPrice: pricing.listPrice,
          currentSellingPrice: pricing.currentSellingPrice,
          promoPrice: pricing.promoPrice,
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

import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, ilike, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { db } from "../../db";
import { products, stockTransactions, suppliers } from "../../db/schema";
import { resolveAccess } from "../../lib/access-control";
import { getSupplierPayableSummary } from "../../lib/ar-ap";
import { HttpError } from "../../lib/http-error";
import { unaccentIlike } from "../../lib/sql-helpers";

type ListSuppliersInput = {
  organizationId: string;
  userId?: string;
  search?: string;
};

type CreateSupplierInput = {
  organizationId: string;
  userId?: string;
  code?: string | null;
  name: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
};

type UpdateSupplierInput = {
  organizationId: string;
  userId?: string;
  id: string;
  code?: string | null;
  name?: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
};

type SupplierRecord = typeof suppliers.$inferSelect;

async function ensureUniqueSupplierCode(
  organizationId: string,
  code: string | null | undefined,
  excludeSupplierId?: string
) {
  const normalizedCode = code?.trim();
  if (!normalizedCode) {
    return;
  }

  const existing = await db.query.suppliers.findFirst({
    where: and(
      eq(suppliers.organizationId, organizationId),
      eq(suppliers.code, normalizedCode),
      isNull(suppliers.deletedAt),
      excludeSupplierId ? ne(suppliers.id, excludeSupplierId) : undefined
    ),
    columns: { id: true },
  });

  if (existing) {
    throw new HttpError(409, "Supplier code already exists in this organization");
  }
}

async function attachProductCounts(organizationId: string, rows: SupplierRecord[]) {
  if (rows.length === 0) {
    return [];
  }

  const supplierIds = rows.map((row) => row.id);
  const countRows = await db
    .select({
      supplierRef: products.supplierRef,
      activeProductCount: sql<number>`count(*)`,
    })
    .from(products)
    .where(
      and(
        eq(products.organizationId, organizationId),
        isNull(products.deletedAt),
        inArray(products.supplierRef, supplierIds)
      )
    )
    .groupBy(products.supplierRef);

  const countBySupplierId = new Map(
    countRows
      .filter(
        (row): row is { supplierRef: string; activeProductCount: number } =>
          typeof row.supplierRef === "string"
      )
      .map((row) => [row.supplierRef, Number(row.activeProductCount)])
  );

  return rows.map((row) => ({
    ...row,
    activeProductCount: countBySupplierId.get(row.id) ?? 0,
  }));
}

export async function listSuppliersService(input: ListSuppliersInput) {
  const { organizationId, userId, search } = input;
  await resolveAccess(organizationId, userId, "product", "view");

  const conditions = [
    eq(suppliers.organizationId, organizationId),
    isNull(suppliers.deletedAt),
  ];

  const normalizedSearch = search?.trim();
  if (normalizedSearch) {
    const likeQuery = `%${normalizedSearch}%`;
    const searchCondition = or(
      unaccentIlike(suppliers.name, likeQuery),
      unaccentIlike(suppliers.code, likeQuery),
      unaccentIlike(suppliers.contactPerson, likeQuery),
      unaccentIlike(suppliers.phone, likeQuery),
      unaccentIlike(suppliers.email, likeQuery)
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  const rows = await db.query.suppliers.findMany({
    where: and(...conditions),
    orderBy: [asc(suppliers.name)],
  });

  return attachProductCounts(organizationId, rows);
}

export async function getSupplierByIdService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  await resolveAccess(organizationId, userId, "product", "view");
  const row = await db.query.suppliers.findFirst({
    where: and(
      eq(suppliers.id, id),
      eq(suppliers.organizationId, organizationId),
      isNull(suppliers.deletedAt)
    ),
  });

  if (!row) {
    throw new HttpError(404, "Supplier not found");
  }

  const [supplier] = await attachProductCounts(organizationId, [row]);
  const productConditions = and(
    eq(products.organizationId, organizationId),
    eq(products.supplierRef, id),
    isNull(products.deletedAt)
  );
  const stockInConditions = and(
    eq(stockTransactions.organizationId, organizationId),
    eq(stockTransactions.supplierId, id),
    eq(stockTransactions.type, "in")
  );

  const [linkedProducts, linkedInventorySummary, stockInSummary, recentStockTransactions] =
    await Promise.all([
      db.query.products.findMany({
        where: productConditions,
        columns: {
          id: true,
          name: true,
          sku: true,
          currentStock: true,
          costPrice: true,
          salePrice: true,
          imageUrl: true,
          updatedAt: true,
          isActive: true,
        },
        orderBy: [asc(products.name)],
      }),
      db
        .select({
          linkedInventoryUnits: sql<number>`coalesce(sum(${products.currentStock}), 0)`,
          linkedInventoryCostValue:
            sql<number>`coalesce(sum(${products.currentStock} * ${products.costPrice}), 0)`,
        })
        .from(products)
        .where(productConditions),
      db
        .select({
          stockInCount: sql<number>`count(*)`,
          stockInQuantity: sql<number>`coalesce(sum(${stockTransactions.quantity}), 0)`,
          lastStockInAt: sql<string | null>`max(${stockTransactions.createdAt})`,
        })
        .from(stockTransactions)
        .where(stockInConditions),
      db
        .select({
          id: stockTransactions.id,
          productId: stockTransactions.productId,
          productName: products.name,
          productSku: products.sku,
          quantity: stockTransactions.quantity,
          notes: stockTransactions.notes,
          referenceType: stockTransactions.referenceType,
          referenceId: stockTransactions.referenceId,
          createdAt: stockTransactions.createdAt,
        })
        .from(stockTransactions)
        .innerJoin(products, eq(products.id, stockTransactions.productId))
        .where(stockInConditions)
        .orderBy(desc(stockTransactions.createdAt))
        .limit(10),
    ]);

  const payableSummary = await getSupplierPayableSummary(organizationId, id);

  return {
    ...supplier,
    payableSummary,
    linkedProducts,
    stockSummary: {
      linkedInventoryUnits: Number(linkedInventorySummary[0]?.linkedInventoryUnits ?? 0),
      linkedInventoryCostValue: Number(linkedInventorySummary[0]?.linkedInventoryCostValue ?? 0),
      stockInCount: Number(stockInSummary[0]?.stockInCount ?? 0),
      stockInQuantity: Number(stockInSummary[0]?.stockInQuantity ?? 0),
      lastStockInAt: stockInSummary[0]?.lastStockInAt ?? null,
    },
    recentStockTransactions: recentStockTransactions.map((transaction) => ({
      ...transaction,
      quantity: Number(transaction.quantity),
    })),
  };
}

export async function createSupplierService(input: CreateSupplierInput) {
  const { organizationId, userId, code, name, contactPerson, phone, email, address, notes } =
    input;
  await resolveAccess(organizationId, userId, "product", "create");
  await ensureUniqueSupplierCode(organizationId, code);

  const [created] = await db
    .insert(suppliers)
    .values({
      id: randomUUID(),
      organizationId,
      code: code ?? null,
      name,
      contactPerson: contactPerson ?? null,
      phone: phone ?? null,
      email: email ?? null,
      address: address ?? null,
      notes: notes ?? null,
      createdBy: userId,
      updatedAt: new Date(),
    })
    .returning();

  return {
    ...created,
    activeProductCount: 0,
  };
}

export async function updateSupplierService(input: UpdateSupplierInput) {
  const { organizationId, userId, id } = input;
  await resolveAccess(organizationId, userId, "product", "update");

  const existing = await db.query.suppliers.findFirst({
    where: and(
      eq(suppliers.id, id),
      eq(suppliers.organizationId, organizationId),
      isNull(suppliers.deletedAt)
    ),
  });

  if (!existing) {
    throw new HttpError(404, "Supplier not found");
  }

  const nextCode = input.code === undefined ? existing.code : input.code;
  await ensureUniqueSupplierCode(organizationId, nextCode, existing.id);

  const [updated] = await db
    .update(suppliers)
    .set({
      code: nextCode,
      name: input.name ?? existing.name,
      contactPerson:
        input.contactPerson === undefined ? existing.contactPerson : input.contactPerson,
      phone: input.phone === undefined ? existing.phone : input.phone,
      email: input.email === undefined ? existing.email : input.email,
      address: input.address === undefined ? existing.address : input.address,
      notes: input.notes === undefined ? existing.notes : input.notes,
      updatedAt: new Date(),
    })
    .where(and(eq(suppliers.id, id), eq(suppliers.organizationId, organizationId)))
    .returning();

  const [supplier] = await attachProductCounts(organizationId, [updated]);
  return supplier;
}

export async function deleteSupplierService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  await resolveAccess(organizationId, userId, "product", "delete");

  const existing = await db.query.suppliers.findFirst({
    where: and(
      eq(suppliers.id, id),
      eq(suppliers.organizationId, organizationId),
      isNull(suppliers.deletedAt)
    ),
    columns: { id: true, name: true },
  });

  if (!existing) {
    throw new HttpError(404, "Supplier not found");
  }

  const linkedProduct = await db.query.products.findFirst({
    where: and(
      eq(products.organizationId, organizationId),
      eq(products.supplierRef, id),
      isNull(products.deletedAt)
    ),
    columns: { id: true },
  });

  if (linkedProduct) {
    throw new HttpError(409, "Cannot delete supplier that still has active products");
  }

  await db
    .update(suppliers)
    .set({
      deletedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(suppliers.id, id), eq(suppliers.organizationId, organizationId)));

  return { deleted: true };
}

export async function ensureSupplierBelongsOrg(
  organizationId: string,
  supplierId: string
) {
  const supplier = await db.query.suppliers.findFirst({
    where: and(
      eq(suppliers.id, supplierId),
      eq(suppliers.organizationId, organizationId),
      isNull(suppliers.deletedAt)
    ),
    columns: { id: true },
  });

  if (!supplier) {
    throw new HttpError(400, "Supplier does not exist in this organization");
  }
}

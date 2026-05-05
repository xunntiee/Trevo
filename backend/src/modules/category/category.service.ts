import { randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "../../db";
import { categories, products } from "../../db/schema";
import { resolveAccess } from "../../lib/access-control";
import { HttpError } from "../../lib/http-error";

type CreateCategoryInput = {
  organizationId: string;
  userId?: string;
  name: string;
  description?: string;
  parentCategoryId?: string;
};

type UpdateCategoryInput = {
  organizationId: string;
  userId?: string;
  id: string;
  name?: string;
  description?: string | null;
  parentCategoryId?: string | null;
};

export async function listCategoriesService(
  organizationId: string,
  userId: string | undefined
) {
  await resolveAccess(organizationId, userId, "category", "view");
  return db.query.categories.findMany({
    where: eq(categories.organizationId, organizationId),
    orderBy: (table, { asc }) => [asc(table.name)],
  });
}

export async function getCategoryByIdService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  await resolveAccess(organizationId, userId, "category", "view");
  const category = await db.query.categories.findFirst({
    where: and(eq(categories.id, id), eq(categories.organizationId, organizationId)),
  });

  if (!category) {
    throw new HttpError(404, "Category not found");
  }

  return category;
}

export async function createCategoryService(input: CreateCategoryInput) {
  const { organizationId, userId, name, description, parentCategoryId } = input;
  await resolveAccess(organizationId, userId, "category", "create");

  if (parentCategoryId) {
    const parent = await db.query.categories.findFirst({
      where: and(
        eq(categories.id, parentCategoryId),
        eq(categories.organizationId, organizationId)
      ),
    });

    if (!parent) {
      throw new HttpError(400, "Parent category does not exist in this organization");
    }
  }

  const [created] = await db
    .insert(categories)
    .values({
      id: randomUUID(),
      organizationId,
      name,
      description,
      parentCategoryId,
      createdBy: userId,
      updatedAt: new Date(),
    })
    .returning();

  return created;
}

export async function updateCategoryService(input: UpdateCategoryInput) {
  const { organizationId, userId, id, name, description, parentCategoryId } = input;
  await resolveAccess(organizationId, userId, "category", "update");

  const existing = await db.query.categories.findFirst({
    where: and(eq(categories.id, id), eq(categories.organizationId, organizationId)),
  });

  if (!existing) {
    throw new HttpError(404, "Category not found");
  }

  if (parentCategoryId === id) {
    throw new HttpError(400, "Category cannot be its own parent");
  }

  if (parentCategoryId) {
    const parent = await db.query.categories.findFirst({
      where: and(
        eq(categories.id, parentCategoryId),
        eq(categories.organizationId, organizationId)
      ),
    });

    if (!parent) {
      throw new HttpError(400, "Parent category does not exist in this organization");
    }
  }

  const [updated] = await db
    .update(categories)
    .set({
      name: name ?? existing.name,
      description: description === undefined ? existing.description : description,
      parentCategoryId:
        parentCategoryId === undefined ? existing.parentCategoryId : parentCategoryId,
      updatedAt: new Date(),
    })
    .where(and(eq(categories.id, id), eq(categories.organizationId, organizationId)))
    .returning();

  return updated;
}

export async function deleteCategoryService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  await resolveAccess(organizationId, userId, "category", "delete");
  const existing = await db.query.categories.findFirst({
    where: and(eq(categories.id, id), eq(categories.organizationId, organizationId)),
  });

  if (!existing) {
    throw new HttpError(404, "Category not found");
  }

  const categoryHasProducts = await db.query.products.findFirst({
    where: and(
      eq(products.organizationId, organizationId),
      eq(products.categoryId, id),
      isNull(products.deletedAt)
    ),
    columns: { id: true },
  });

  if (categoryHasProducts) {
    throw new HttpError(409, "Cannot delete category that still has active products");
  }

  const hasChildren = await db.query.categories.findFirst({
    where: and(
      eq(categories.organizationId, organizationId),
      eq(categories.parentCategoryId, id)
    ),
    columns: { id: true },
  });

  if (hasChildren) {
    throw new HttpError(409, "Cannot delete category that has child categories");
  }

  await db
    .delete(categories)
    .where(and(eq(categories.id, id), eq(categories.organizationId, organizationId)));

  return { success: true };
}

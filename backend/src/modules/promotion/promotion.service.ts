import { randomUUID } from "node:crypto";
import { and, asc, eq, ilike, isNull, ne, or } from "drizzle-orm";
import { db } from "../../db";
import { promotions } from "../../db/schema";
import { resolveAccess } from "../../lib/access-control";
import { HttpError } from "../../lib/http-error";
import {
  explainPromotionFailure,
  normalizePromotionCode,
  resolvePromotionDiscount,
  type PromotionLike,
} from "./promotion-engine";

type ListPromotionsInput = {
  organizationId: string;
  userId?: string;
  search?: string;
  active?: "all" | "active" | "inactive";
};

type CreatePromotionInput = {
  organizationId: string;
  userId?: string;
  code: string;
  name: string;
  description?: string | null;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderSubtotal?: number;
  maxDiscountAmount?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  usageLimit?: number | null;
  isActive?: boolean;
};

type UpdatePromotionInput = {
  organizationId: string;
  userId?: string;
  id: string;
  code?: string;
  name?: string;
  description?: string | null;
  discountType?: "percentage" | "fixed";
  discountValue?: number;
  minOrderSubtotal?: number;
  maxDiscountAmount?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  usageLimit?: number | null;
  isActive?: boolean;
};

export type PromotionRecord = typeof promotions.$inferSelect;

function toDate(value?: string | null) {
  return value ? new Date(value) : null;
}

function isCurrentlyActive(row: PromotionLike, now: Date = new Date()) {
  return resolvePromotionDiscount({ ...row, minOrderSubtotal: 0 }, Number.MAX_SAFE_INTEGER, now).ok;
}

async function ensureUniquePromotionCode(
  organizationId: string,
  code: string,
  excludePromotionId?: string
) {
  const existing = await db.query.promotions.findFirst({
    where: and(
      eq(promotions.organizationId, organizationId),
      eq(promotions.code, normalizePromotionCode(code)),
      isNull(promotions.deletedAt),
      excludePromotionId ? ne(promotions.id, excludePromotionId) : undefined
    ),
    columns: { id: true },
  });

  if (existing) {
    throw new HttpError(409, "Promotion code already exists in this organization");
  }
}

function mapPromotion(row: PromotionRecord) {
  return {
    ...row,
    isCurrentlyActive: isCurrentlyActive({
      code: row.code,
      name: row.name,
      discountType: row.discountType as "percentage" | "fixed",
      discountValue: row.discountValue,
      minOrderSubtotal: row.minOrderSubtotal,
      maxDiscountAmount: row.maxDiscountAmount,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      usageLimit: row.usageLimit,
      usedCount: row.usedCount,
      isActive: row.isActive,
    }),
  };
}

export async function listPromotionsService(input: ListPromotionsInput) {
  const { organizationId, userId, search, active = "all" } = input;
  await resolveAccess(organizationId, userId, "product", "view");

  const conditions = [
    eq(promotions.organizationId, organizationId),
    isNull(promotions.deletedAt),
  ];

  if (active === "active") {
    conditions.push(eq(promotions.isActive, true));
  } else if (active === "inactive") {
    conditions.push(eq(promotions.isActive, false));
  }

  const normalizedSearch = search?.trim();
  if (normalizedSearch) {
    const likeQuery = `%${normalizedSearch}%`;
    const searchCondition = or(
      ilike(promotions.code, likeQuery),
      ilike(promotions.name, likeQuery),
      ilike(promotions.description, likeQuery)
    );
    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  const rows = await db.query.promotions.findMany({
    where: and(...conditions),
    orderBy: [asc(promotions.code)],
  });

  return rows.map(mapPromotion);
}

export async function getPromotionByIdService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  await resolveAccess(organizationId, userId, "product", "view");
  const row = await db.query.promotions.findFirst({
    where: and(
      eq(promotions.id, id),
      eq(promotions.organizationId, organizationId),
      isNull(promotions.deletedAt)
    ),
  });

  if (!row) {
    throw new HttpError(404, "Promotion not found");
  }

  return mapPromotion(row);
}

export async function createPromotionService(input: CreatePromotionInput) {
  const {
    organizationId,
    userId,
    code,
    name,
    description,
    discountType,
    discountValue,
    minOrderSubtotal = 0,
    maxDiscountAmount,
    startsAt,
    endsAt,
    usageLimit,
    isActive = true,
  } = input;
  await resolveAccess(organizationId, userId, "product", "create");
  await ensureUniquePromotionCode(organizationId, code);

  const [created] = await db
    .insert(promotions)
    .values({
      id: randomUUID(),
      organizationId,
      code: normalizePromotionCode(code),
      name,
      description: description ?? null,
      discountType,
      discountValue,
      minOrderSubtotal,
      maxDiscountAmount: maxDiscountAmount ?? null,
      startsAt: toDate(startsAt),
      endsAt: toDate(endsAt),
      usageLimit: usageLimit ?? null,
      usedCount: 0,
      isActive,
      createdBy: userId,
      updatedAt: new Date(),
    })
    .returning();

  return mapPromotion(created);
}

export async function updatePromotionService(input: UpdatePromotionInput) {
  const { organizationId, userId, id } = input;
  await resolveAccess(organizationId, userId, "product", "update");

  const existing = await db.query.promotions.findFirst({
    where: and(
      eq(promotions.id, id),
      eq(promotions.organizationId, organizationId),
      isNull(promotions.deletedAt)
    ),
  });

  if (!existing) {
    throw new HttpError(404, "Promotion not found");
  }

  const nextCode =
    input.code === undefined ? existing.code : normalizePromotionCode(input.code);
  await ensureUniquePromotionCode(organizationId, nextCode, existing.id);

  const [updated] = await db
    .update(promotions)
    .set({
      code: nextCode,
      name: input.name ?? existing.name,
      description: input.description === undefined ? existing.description : input.description,
      discountType: input.discountType ?? (existing.discountType as "percentage" | "fixed"),
      discountValue: input.discountValue ?? existing.discountValue,
      minOrderSubtotal: input.minOrderSubtotal ?? existing.minOrderSubtotal,
      maxDiscountAmount:
        input.maxDiscountAmount === undefined
          ? existing.maxDiscountAmount
          : input.maxDiscountAmount,
      startsAt: input.startsAt === undefined ? existing.startsAt : toDate(input.startsAt),
      endsAt: input.endsAt === undefined ? existing.endsAt : toDate(input.endsAt),
      usageLimit: input.usageLimit === undefined ? existing.usageLimit : input.usageLimit,
      isActive: input.isActive ?? existing.isActive,
      updatedAt: new Date(),
    })
    .where(and(eq(promotions.id, id), eq(promotions.organizationId, organizationId)))
    .returning();

  return mapPromotion(updated);
}

export async function deletePromotionService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  await resolveAccess(organizationId, userId, "product", "delete");

  const existing = await db.query.promotions.findFirst({
    where: and(
      eq(promotions.id, id),
      eq(promotions.organizationId, organizationId),
      isNull(promotions.deletedAt)
    ),
    columns: { id: true },
  });

  if (!existing) {
    throw new HttpError(404, "Promotion not found");
  }

  await db
    .update(promotions)
    .set({
      deletedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(promotions.id, id), eq(promotions.organizationId, organizationId)));

  return { deleted: true };
}

export async function resolvePromotionForOrder(
  organizationId: string,
  promotionCode: string,
  subtotal: number
) {
  const normalizedCode = normalizePromotionCode(promotionCode);
  const row = await db.query.promotions.findFirst({
    where: and(
      eq(promotions.organizationId, organizationId),
      eq(promotions.code, normalizedCode),
      isNull(promotions.deletedAt)
    ),
  });

  if (!row) {
    throw new HttpError(400, "Mã khuyến mãi không tồn tại trong tổ chức này.");
  }

  const resolution = resolvePromotionDiscount(
    {
      code: row.code,
      name: row.name,
      discountType: row.discountType as "percentage" | "fixed",
      discountValue: row.discountValue,
      minOrderSubtotal: row.minOrderSubtotal,
      maxDiscountAmount: row.maxDiscountAmount,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      usageLimit: row.usageLimit,
      usedCount: row.usedCount,
      isActive: row.isActive,
    },
    subtotal
  );

  if (!resolution.ok) {
    throw new HttpError(400, explainPromotionFailure(resolution.reason));
  }

  return {
    promotion: row,
    discountAmount: resolution.discountAmount,
  };
}

import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { db } from "../../db";
import { env } from "../../config/env";
import { customers, loyaltyLedger, orders } from "../../db/schema";
import { assertOwnScope, resolveAccess } from "../../lib/access-control";
import { HttpError } from "../../lib/http-error";
import { unaccentIlike } from "../../lib/sql-helpers";
import { redeemCustomerLoyaltyTx } from "./customer-loyalty";

type ListCustomersInput = {
  organizationId: string;
  userId?: string;
  page?: number;
  limit?: number;
  search?: string;
};

type CreateCustomerInput = {
  organizationId: string;
  userId?: string;
  name: string;
  customerCode?: string;
  customerType?: "retail" | "wholesale" | "distributor" | "company";
  status?: "active" | "blocked" | "archived";
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
  companyName?: string;
  taxCode?: string;
  contactPerson?: string;
  avatarUrl?: string;
  sourceChannel?: string;
  preferredPaymentMethod?: string;
  paymentTermsDays?: number;
  creditLimit?: number;
  currentDebt?: number;
};

type UpdateCustomerInput = {
  organizationId: string;
  userId?: string;
  id: string;
  name?: string;
  customerCode?: string | null;
  customerType?: "retail" | "wholesale" | "distributor" | "company";
  status?: "active" | "blocked" | "archived";
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  companyName?: string | null;
  taxCode?: string | null;
  contactPerson?: string | null;
  avatarUrl?: string | null;
  sourceChannel?: string | null;
  preferredPaymentMethod?: string | null;
  paymentTermsDays?: number | null;
  creditLimit?: number | null;
  currentDebt?: number | null;
};

type RedeemCustomerLoyaltyInput = {
  organizationId: string;
  userId?: string;
  id: string;
  points: number;
  note?: string | null;
};

export async function listCustomersService(input: ListCustomersInput) {
  const { organizationId, userId, page = 1, limit = 20, search } = input;
  const access = await resolveAccess(organizationId, userId, "customer", "view");
  const safePage = Number.isFinite(page) && page > 0 ? page : 1;
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, 100) : 20;
  const offset = (safePage - 1) * safeLimit;
  const safeSearch = search?.trim();

  const filters = [eq(customers.organizationId, organizationId), isNull(customers.deletedAt)];
  if (access.scope === "own") {
    const ownCondition = or(
      eq(customers.createdBy, access.userId),
      eq(customers.assignedTo, access.memberId)
    );
    if (ownCondition) {
      filters.push(ownCondition);
    }
  }
  if (safeSearch) {
    const likeQuery = `%${safeSearch}%`;
    // Unaccent ILIKE — "nguyen van" match "Nguyễn Văn".
    const searchCondition = or(
      unaccentIlike(customers.name, likeQuery),
      unaccentIlike(customers.customerCode, likeQuery),
      unaccentIlike(customers.companyName, likeQuery),
      unaccentIlike(customers.phone, likeQuery),
      unaccentIlike(customers.email, likeQuery),
      unaccentIlike(customers.address, likeQuery)
    );
    if (searchCondition) {
      filters.push(searchCondition);
    }
  }
  const listCondition = and(...filters);

  const data = await db.query.customers.findMany({
    where: listCondition,
    // Stable pagination: tiebreaker `id` chống case 2 customer cùng millisecond
    // → kết quả page 1, 2 có thể overlap/skip nếu chỉ sort createdAt.
    orderBy: [desc(customers.createdAt), asc(customers.id)],
    limit: safeLimit,
    offset,
  });

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)` })
    .from(customers)
    .where(listCondition);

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

export async function getCustomerByIdService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  const access = await resolveAccess(organizationId, userId, "customer", "view");

  const customer = await db.query.customers.findFirst({
    where: and(
      eq(customers.id, id),
      eq(customers.organizationId, organizationId),
      isNull(customers.deletedAt)
    ),
  });

  if (!customer) {
    throw new HttpError(404, "Customer not found");
  }

  assertOwnScope(
    access.scope,
    { createdBy: customer.createdBy, assignedTo: customer.assignedTo },
    { userId: access.userId, memberId: access.memberId },
    "customers"
  );

  const [recentOrders, loyaltyEntries, [stats]] = await Promise.all([
    db.query.orders.findMany({
      where: and(eq(orders.organizationId, organizationId), eq(orders.customerId, customer.id)),
      orderBy: [desc(orders.createdAt)],
      limit: 10,
      columns: {
        id: true,
        orderNumber: true,
        status: true,
        paymentStatus: true,
        shippingStatus: true,
        total: true,
        createdAt: true,
      },
    }),
    env.LOYALTY_ENABLED
      ? db.query.loyaltyLedger.findMany({
          where: and(
            eq(loyaltyLedger.organizationId, organizationId),
            eq(loyaltyLedger.customerId, customer.id)
          ),
          orderBy: [desc(loyaltyLedger.createdAt)],
          limit: 20,
          columns: {
            id: true,
            entryType: true,
            referenceType: true,
            referenceId: true,
            points: true,
            balanceAfter: true,
            note: true,
            createdAt: true,
          },
        })
      : Promise.resolve([]),
    db
      .select({
        orderCount: sql<number>`count(*)`,
        lifetimeValue: sql<number>`coalesce(sum(${orders.total}), 0)`,
        lastOrderAt: sql<Date | null>`max(${orders.createdAt})`,
      })
      .from(orders)
      .where(and(eq(orders.organizationId, organizationId), eq(orders.customerId, customer.id))),
  ]);

  return {
    customer,
    loyaltyEntries,
    recentOrders,
    stats: {
      orderCount: Number(stats?.orderCount ?? 0),
      lifetimeValue: Number(stats?.lifetimeValue ?? 0),
      lastOrderAt: stats?.lastOrderAt ? new Date(stats.lastOrderAt).toISOString() : null,
    },
  };
}

export async function createCustomerService(input: CreateCustomerInput) {
  const {
    organizationId,
    userId,
    name,
    customerCode,
    customerType,
    status,
    phone,
    email,
    address,
    notes,
    companyName,
    taxCode,
    contactPerson,
    avatarUrl,
    sourceChannel,
    preferredPaymentMethod,
    paymentTermsDays,
    creditLimit,
    currentDebt,
  } = input;
  const access = await resolveAccess(organizationId, userId, "customer", "create");

  const [created] = await db
    .insert(customers)
    .values({
      id: randomUUID(),
      organizationId,
      customerCode,
      name,
      customerType: customerType ?? "retail",
      status: status ?? "active",
      phone,
      email,
      address,
      notes,
      companyName,
      taxCode,
      contactPerson,
      avatarUrl,
      sourceChannel,
      preferredPaymentMethod,
      paymentTermsDays,
      creditLimit: creditLimit ?? 0,
      currentDebt: currentDebt ?? 0,
      createdBy: access.userId,
      assignedTo: access.memberId,
      updatedAt: new Date(),
    })
    .returning();

  return created;
}

export async function updateCustomerService(input: UpdateCustomerInput) {
  const { organizationId, userId, id } = input;
  const access = await resolveAccess(organizationId, userId, "customer", "update");

  const existing = await db.query.customers.findFirst({
    where: and(
      eq(customers.id, id),
      eq(customers.organizationId, organizationId),
      isNull(customers.deletedAt)
    ),
  });

  if (!existing) {
    throw new HttpError(404, "Customer not found");
  }

  assertOwnScope(
    access.scope,
    { createdBy: existing.createdBy, assignedTo: existing.assignedTo },
    { userId: access.userId, memberId: access.memberId },
    "customers"
  );

  const [updated] = await db
    .update(customers)
    .set({
      name: input.name ?? existing.name,
      customerCode:
        input.customerCode === undefined ? existing.customerCode : input.customerCode,
      customerType: input.customerType ?? existing.customerType,
      status: input.status ?? existing.status,
      phone: input.phone === undefined ? existing.phone : input.phone,
      email: input.email === undefined ? existing.email : input.email,
      address: input.address === undefined ? existing.address : input.address,
      notes: input.notes === undefined ? existing.notes : input.notes,
      companyName:
        input.companyName === undefined ? existing.companyName : input.companyName,
      taxCode: input.taxCode === undefined ? existing.taxCode : input.taxCode,
      contactPerson:
        input.contactPerson === undefined
          ? existing.contactPerson
          : input.contactPerson,
      avatarUrl: input.avatarUrl === undefined ? existing.avatarUrl : input.avatarUrl,
      sourceChannel:
        input.sourceChannel === undefined ? existing.sourceChannel : input.sourceChannel,
      preferredPaymentMethod:
        input.preferredPaymentMethod === undefined
          ? existing.preferredPaymentMethod
          : input.preferredPaymentMethod,
      paymentTermsDays:
        input.paymentTermsDays === undefined
          ? existing.paymentTermsDays
          : input.paymentTermsDays,
      creditLimit:
        input.creditLimit === undefined ? existing.creditLimit : (input.creditLimit ?? 0),
      currentDebt:
        input.currentDebt === undefined ? existing.currentDebt : (input.currentDebt ?? 0),
      updatedAt: new Date(),
    })
    .where(and(eq(customers.id, id), eq(customers.organizationId, organizationId)))
    .returning();

  return updated;
}

export async function deleteCustomerService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  const access = await resolveAccess(organizationId, userId, "customer", "delete");

  const existing = await db.query.customers.findFirst({
    where: and(
      eq(customers.id, id),
      eq(customers.organizationId, organizationId),
      isNull(customers.deletedAt)
    ),
  });

  if (!existing) {
    throw new HttpError(404, "Customer not found");
  }

  assertOwnScope(
    access.scope,
    { createdBy: existing.createdBy, assignedTo: existing.assignedTo },
    { userId: access.userId, memberId: access.memberId },
    "customers"
  );

  await db
    .update(customers)
    .set({
      deletedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(customers.id, id), eq(customers.organizationId, organizationId)));

  return { deleted: true };
}

export async function redeemCustomerLoyaltyService(input: RedeemCustomerLoyaltyInput) {
  if (!env.LOYALTY_ENABLED) {
    throw new HttpError(404, "Loyalty is disabled");
  }

  const access = await resolveAccess(
    input.organizationId,
    input.userId,
    "customer",
    "update"
  );

  const existing = await db.query.customers.findFirst({
    where: and(
      eq(customers.id, input.id),
      eq(customers.organizationId, input.organizationId),
      isNull(customers.deletedAt)
    ),
  });

  if (!existing) {
    throw new HttpError(404, "Customer not found");
  }

  assertOwnScope(
    access.scope,
    { createdBy: existing.createdBy, assignedTo: existing.assignedTo },
    { userId: access.userId, memberId: access.memberId },
    "customers"
  );

  return db.transaction(async (tx) => {
    const result = await redeemCustomerLoyaltyTx(tx, {
      organizationId: input.organizationId,
      customerId: input.id,
      points: input.points,
      note: input.note ?? null,
      createdBy: access.userId,
    });

    const [customer] = await tx
      .select()
      .from(customers)
      .where(and(eq(customers.id, input.id), eq(customers.organizationId, input.organizationId)))
      .limit(1);

    if (!customer) {
      throw new HttpError(404, "Customer not found");
    }

    return {
      customer,
      loyaltyEntry: result.loyaltyEntry,
    };
  });
}

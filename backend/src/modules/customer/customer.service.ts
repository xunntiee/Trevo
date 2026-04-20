import { randomUUID } from "node:crypto";
import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "../../db";
import { customers } from "../../db/schema";
import { assertOwnScope, resolveAccess } from "../../lib/access-control";
import { HttpError } from "../../lib/http-error";

type ListCustomersInput = {
  organizationId: string;
  userId?: string;
  page?: number;
  limit?: number;
};

type CreateCustomerInput = {
  organizationId: string;
  userId?: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
};

type UpdateCustomerInput = {
  organizationId: string;
  userId?: string;
  id: string;
  name?: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
};

export async function listCustomersService(input: ListCustomersInput) {
  const { organizationId, userId, page = 1, limit = 20 } = input;
  const access = await resolveAccess(organizationId, userId, "customer", "view");
  const safePage = Number.isFinite(page) && page > 0 ? page : 1;
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, 100) : 20;
  const offset = (safePage - 1) * safeLimit;

  const listCondition =
    access.scope === "all"
      ? and(eq(customers.organizationId, organizationId), isNull(customers.deletedAt))
      : and(
          eq(customers.organizationId, organizationId),
          isNull(customers.deletedAt),
          or(
            eq(customers.createdBy, access.userId),
            eq(customers.assignedTo, access.memberId)
          )
        );

  const data = await db.query.customers.findMany({
    where: listCondition,
    orderBy: [desc(customers.createdAt)],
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

  return customer;
}

export async function createCustomerService(input: CreateCustomerInput) {
  const { organizationId, userId, name, phone, email, address, notes } = input;
  const access = await resolveAccess(organizationId, userId, "customer", "create");

  const [created] = await db
    .insert(customers)
    .values({
      id: randomUUID(),
      organizationId,
      name,
      phone,
      email,
      address,
      notes,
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
      phone: input.phone === undefined ? existing.phone : input.phone,
      email: input.email === undefined ? existing.email : input.email,
      address: input.address === undefined ? existing.address : input.address,
      notes: input.notes === undefined ? existing.notes : input.notes,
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

  return { success: true };
}

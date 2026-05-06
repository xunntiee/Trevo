import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db } from "../../db";
import { customers, member, orders, user } from "../../db/schema";
import { resolveMembership } from "../../lib/access-control";

export async function listWorkspaceMembersService(
  organizationId: string,
  userId: string | undefined
) {
  await resolveMembership(organizationId, userId);

  const [rows, orderCounts, customerCounts] = await Promise.all([
    db
      .select({
        memberId: member.id,
        userId: user.id,
        name: user.name,
        email: user.email,
        role: member.role,
      })
      .from(member)
      .innerJoin(user, eq(member.userId, user.id))
      .where(eq(member.organizationId, organizationId))
      .orderBy(asc(member.createdAt)),
    db
      .select({
        memberId: orders.assignedTo,
        total: sql<number>`count(*)`,
      })
      .from(orders)
      .where(eq(orders.organizationId, organizationId))
      .groupBy(orders.assignedTo),
    db
      .select({
        memberId: customers.assignedTo,
        total: sql<number>`count(*)`,
      })
      .from(customers)
      .where(and(eq(customers.organizationId, organizationId), isNull(customers.deletedAt)))
      .groupBy(customers.assignedTo),
  ]);

  const orderCountByMemberId = new Map(
    orderCounts
      .filter((row): row is { memberId: string; total: number } => Boolean(row.memberId))
      .map((row) => [row.memberId, Number(row.total)])
  );
  const customerCountByMemberId = new Map(
    customerCounts
      .filter((row): row is { memberId: string; total: number } => Boolean(row.memberId))
      .map((row) => [row.memberId, Number(row.total)])
  );

  return rows.map((row) => ({
    ...row,
    assignedOrderCount: orderCountByMemberId.get(row.memberId) ?? 0,
    assignedCustomerCount: customerCountByMemberId.get(row.memberId) ?? 0,
  }));
}

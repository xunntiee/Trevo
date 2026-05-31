import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "../../db";
import { customers, orders } from "../../db/schema";

export const LOYALTY_SPEND_PER_POINT = 10_000;

export const loyaltyTierThresholds = [
  { minimumPoints: 700, tier: "Platinum" },
  { minimumPoints: 300, tier: "Gold" },
  { minimumPoints: 100, tier: "Silver" },
  { minimumPoints: 0, tier: "Member" },
] as const;

type LoyaltyDbClient = Pick<typeof db, "select" | "update">;

export function calculateLoyaltyPoints(totalSpent: number) {
  if (!Number.isFinite(totalSpent) || totalSpent <= 0) {
    return 0;
  }

  return Math.floor(totalSpent / LOYALTY_SPEND_PER_POINT);
}

export function resolveLoyaltyTier(points: number) {
  const safePoints = Number.isFinite(points) ? Math.max(0, Math.floor(points)) : 0;

  return (
    loyaltyTierThresholds.find((rule) => safePoints >= rule.minimumPoints)?.tier ??
    loyaltyTierThresholds[loyaltyTierThresholds.length - 1].tier
  );
}

export async function syncCustomerLoyaltyTx(
  client: LoyaltyDbClient,
  input: {
    organizationId: string;
    customerId: string;
    now?: Date;
  }
) {
  const now = input.now ?? new Date();
  const [summary] = await client
    .select({
      totalSpent: sql<number>`coalesce(sum(${orders.total}), 0)`,
    })
    .from(orders)
    .where(
      and(
        eq(orders.organizationId, input.organizationId),
        eq(orders.customerId, input.customerId),
        eq(orders.paymentStatus, "paid"),
        ne(orders.status, "cancelled")
      )
    );

  const totalSpent = Number(summary?.totalSpent ?? 0);
  const loyaltyPoints = calculateLoyaltyPoints(totalSpent);
  const loyaltyTier = resolveLoyaltyTier(loyaltyPoints);

  await client
    .update(customers)
    .set({
      loyaltyPoints,
      loyaltyTier,
      updatedAt: now,
    })
    .where(
      and(
        eq(customers.id, input.customerId),
        eq(customers.organizationId, input.organizationId)
      )
    );

  return {
    totalSpent,
    loyaltyPoints,
    loyaltyTier,
  };
}

import { randomUUID } from "node:crypto";
import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "../../db";
import { customers, loyaltyLedger, orders } from "../../db/schema";
import { HttpError } from "../../lib/http-error";

export const LOYALTY_SPEND_PER_POINT = 10_000;

export const loyaltyTierThresholds = [
  { minimumPoints: 700, tier: "Platinum" },
  { minimumPoints: 300, tier: "Gold" },
  { minimumPoints: 100, tier: "Silver" },
  { minimumPoints: 0, tier: "Member" },
] as const;

type LoyaltyDbClient = Pick<typeof db, "insert" | "select" | "update" | "query">;

type LoyaltyReferenceType = "adjustment" | "order" | "redeem";
type LoyaltyEntryType = "earn" | "expire" | "redeem" | "revoke";

function buildLoyaltyNote(input: {
  entryType: "earn" | "revoke";
  referenceType?: LoyaltyReferenceType;
  referenceLabel?: string;
}) {
  if (input.referenceType === "order" && input.referenceLabel) {
    return input.entryType === "earn"
      ? `Cộng điểm loyalty từ đơn ${input.referenceLabel}`
      : `Điều chỉnh loyalty do thay đổi đơn ${input.referenceLabel}`;
  }

  return input.entryType === "earn"
    ? "Cộng điểm loyalty"
    : "Điều chỉnh điểm loyalty";
}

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

async function getLoyaltyLedgerPointSummaryTx(
  client: LoyaltyDbClient,
  input: {
    organizationId: string;
    customerId: string;
  }
) {
  const [ledgerSummary] = await client
    .select({
      totalPoints: sql<number>`coalesce(sum(${loyaltyLedger.points}), 0)`,
      syncedPoints: sql<number>`coalesce(sum(case when ${loyaltyLedger.entryType} in ('earn', 'revoke') then ${loyaltyLedger.points} else 0 end), 0)`,
    })
    .from(loyaltyLedger)
    .where(
      and(
        eq(loyaltyLedger.organizationId, input.organizationId),
        eq(loyaltyLedger.customerId, input.customerId)
      )
    );

  return {
    totalPoints: Number(ledgerSummary?.totalPoints ?? 0),
    syncedPoints: Number(ledgerSummary?.syncedPoints ?? 0),
  };
}

export async function syncCustomerLoyaltyTx(
  client: LoyaltyDbClient,
  input: {
    organizationId: string;
    customerId: string;
    createdBy?: string;
    now?: Date;
    referenceId?: string;
    referenceLabel?: string;
    referenceType?: LoyaltyReferenceType;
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
  const earnedPoints = calculateLoyaltyPoints(totalSpent);
  const { syncedPoints, totalPoints } = await getLoyaltyLedgerPointSummaryTx(client, {
    organizationId: input.organizationId,
    customerId: input.customerId,
  });
  const pointsDelta = earnedPoints - syncedPoints;
  const loyaltyPoints = totalPoints + pointsDelta;
  const loyaltyTier = resolveLoyaltyTier(loyaltyPoints);

  if (pointsDelta !== 0) {
    await client.insert(loyaltyLedger).values({
      id: randomUUID(),
      organizationId: input.organizationId,
      customerId: input.customerId,
      entryType: pointsDelta > 0 ? "earn" : "revoke",
      referenceType: input.referenceType ?? "adjustment",
      referenceId: input.referenceId ?? null,
      points: pointsDelta,
      balanceAfter: loyaltyPoints,
      note: buildLoyaltyNote({
        entryType: pointsDelta > 0 ? "earn" : "revoke",
        referenceType: input.referenceType,
        referenceLabel: input.referenceLabel,
      }),
      createdBy: input.createdBy ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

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
    pointsDelta,
    totalSpent,
    loyaltyPoints,
    loyaltyTier,
  };
}

function buildRedeemNote(points: number, note?: string | null) {
  const safeNote = note?.trim();

  if (safeNote) {
    return safeNote;
  }

  return `Đổi ${points} điểm loyalty`;
}

export async function redeemCustomerLoyaltyTx(
  client: LoyaltyDbClient,
  input: {
    organizationId: string;
    customerId: string;
    points: number;
    createdBy?: string;
    note?: string | null;
    now?: Date;
  }
) {
  const now = input.now ?? new Date();
  const safePoints = Math.max(1, Math.floor(input.points));

  // Atomic conditional deduct: trừ điểm CHỈ khi đủ điểm. Chống race condition
  // khi 2 request redeem cùng lúc (vd ấn nút "Đổi" 2 lần): cả 2 đọc 50 điểm,
  // cả 2 thấy đủ 30 → cả 2 trừ → âm điểm. Với conditional UPDATE + RETURNING,
  // chỉ 1 request thấy affected row, request thứ 2 affected=0 → throw 400.
  const [updatedCustomer] = await client
    .update(customers)
    .set({
      loyaltyPoints: sql`${customers.loyaltyPoints} - ${safePoints}`,
      updatedAt: now,
    })
    .where(
      and(
        eq(customers.id, input.customerId),
        eq(customers.organizationId, input.organizationId),
        sql`${customers.loyaltyPoints} >= ${safePoints}`
      )
    )
    .returning({
      loyaltyPoints: customers.loyaltyPoints,
    });

  if (!updatedCustomer) {
    // Phân biệt 404 vs 400: query customer xem tồn tại không.
    const customer = await client.query.customers.findFirst({
      where: and(
        eq(customers.id, input.customerId),
        eq(customers.organizationId, input.organizationId)
      ),
      columns: { id: true },
    });
    if (!customer) {
      throw new HttpError(404, "Customer not found");
    }
    throw new HttpError(400, "Khách hàng không đủ điểm loyalty để đổi.");
  }

  const balanceAfter = Number(updatedCustomer.loyaltyPoints ?? 0);
  const loyaltyTier = resolveLoyaltyTier(balanceAfter);

  const [loyaltyEntry] = await client
    .insert(loyaltyLedger)
    .values({
      id: randomUUID(),
      organizationId: input.organizationId,
      customerId: input.customerId,
      entryType: "redeem" as LoyaltyEntryType,
      referenceType: "redeem",
      referenceId: null,
      points: -safePoints,
      balanceAfter,
      note: buildRedeemNote(safePoints, input.note),
      createdBy: input.createdBy ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .returning({
      id: loyaltyLedger.id,
      entryType: loyaltyLedger.entryType,
      referenceType: loyaltyLedger.referenceType,
      referenceId: loyaltyLedger.referenceId,
      points: loyaltyLedger.points,
      balanceAfter: loyaltyLedger.balanceAfter,
      note: loyaltyLedger.note,
      createdAt: loyaltyLedger.createdAt,
    });

  // Sync tier sau khi đã trừ điểm.
  await client
    .update(customers)
    .set({ loyaltyTier, updatedAt: now })
    .where(
      and(
        eq(customers.id, input.customerId),
        eq(customers.organizationId, input.organizationId)
      )
    );

  return {
    loyaltyEntry,
    loyaltyPoints: balanceAfter,
    loyaltyTier,
  };
}

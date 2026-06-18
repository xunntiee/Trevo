import { eq, inArray } from "drizzle-orm";
import { closeDb, db } from "../db";
import {
  account,
  auditLogs,
  customers,
  departments,
  expenses,
  incomes,
  invitation,
  jobRoles,
  loyaltyLedger,
  member,
  memberProfiles,
  orderDailyMetrics,
  orders,
  organization,
  paymentEvents,
  paymentTransactions,
  products,
  promotions,
  purchaseOrders,
  session,
  stockReservations,
  stockTransactions,
  suppliers,
  categories,
  user,
} from "../db/schema";
import { teaStationOrgSlug, teaStationTeamAccounts } from "./tea-station-fixtures";

export async function resetTeaStationData(options?: { quiet?: boolean }) {
  const org = await db.query.organization.findFirst({
    where: eq(organization.slug, teaStationOrgSlug),
    columns: { id: true, slug: true, name: true },
  });

  if (!org) {
    throw new Error(
      `Organization slug "${teaStationOrgSlug}" not found. Create the Tea Station org first.`
    );
  }

  const orgMembers = await db.query.member.findMany({
    where: eq(member.organizationId, org.id),
    columns: { id: true, userId: true, role: true },
  });

  const removableMemberIds = orgMembers
    .filter((item) => item.role !== "owner")
    .map((item) => item.id);

  const seededEmails = teaStationTeamAccounts.map((item) => item.email);
  const seededUsers = await db.query.user.findMany({
    where: inArray(user.email, seededEmails),
    columns: { id: true, email: true },
  });

  const seededUserIds = seededUsers.map((item) => item.id);

  await db.transaction(async (tx) => {
    await tx.delete(orderDailyMetrics).where(eq(orderDailyMetrics.organizationId, org.id));
    await tx.delete(auditLogs).where(eq(auditLogs.organizationId, org.id));
    await tx.delete(loyaltyLedger).where(eq(loyaltyLedger.organizationId, org.id));
    await tx.delete(paymentEvents).where(eq(paymentEvents.organizationId, org.id));
    await tx.delete(stockReservations).where(eq(stockReservations.organizationId, org.id));
    await tx
      .delete(paymentTransactions)
      .where(eq(paymentTransactions.organizationId, org.id));
    await tx.delete(incomes).where(eq(incomes.organizationId, org.id));
    await tx.delete(expenses).where(eq(expenses.organizationId, org.id));
    await tx.delete(orders).where(eq(orders.organizationId, org.id));
    await tx.delete(purchaseOrders).where(eq(purchaseOrders.organizationId, org.id));
    await tx.delete(stockTransactions).where(eq(stockTransactions.organizationId, org.id));
    await tx.delete(products).where(eq(products.organizationId, org.id));
    await tx.delete(promotions).where(eq(promotions.organizationId, org.id));
    await tx.delete(categories).where(eq(categories.organizationId, org.id));
    await tx.delete(customers).where(eq(customers.organizationId, org.id));
    await tx.delete(suppliers).where(eq(suppliers.organizationId, org.id));
    await tx.delete(memberProfiles).where(eq(memberProfiles.organizationId, org.id));
    await tx.delete(invitation).where(eq(invitation.organizationId, org.id));
    await tx.delete(departments).where(eq(departments.organizationId, org.id));
    await tx.delete(jobRoles).where(eq(jobRoles.organizationId, org.id));

    if (removableMemberIds.length > 0) {
      await tx.delete(member).where(inArray(member.id, removableMemberIds));
    }

    if (seededUserIds.length > 0) {
      await tx.delete(session).where(inArray(session.userId, seededUserIds));
      await tx.delete(account).where(inArray(account.userId, seededUserIds));
      await tx.delete(user).where(inArray(user.id, seededUserIds));
    }
  });

  if (!options?.quiet) {
    console.log(`Reset Tea Station data completed for org ${org.slug} (${org.id})`);
  }
}

async function main() {
  try {
    await resetTeaStationData();
  } finally {
    await closeDb();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("Reset Tea Station data failed");
    console.error(error);
    process.exit(1);
  });
}

import { eq, inArray } from "drizzle-orm";
import { closeDb, db } from "../db";
import {
  account,
  apiKeys,
  auditLogs,
  categories,
  customers,
  departments,
  expenses,
  incomes,
  invitation,
  jobRoles,
  loyaltyLedger,
  member,
  memberProfiles,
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
  user,
} from "../db/schema";
import { demoAccounts, demoOrganization } from "./demo-fixtures";

export async function resetDemoData(options?: { quiet?: boolean }) {
  const demoEmails = [demoAccounts.owner.email, demoAccounts.member.email];
  const demoUsers = await db.query.user.findMany({
    where: inArray(user.email, demoEmails),
    columns: {
      id: true,
      email: true,
    },
  });

  const userIds = demoUsers.map((item) => item.id);

  await db.transaction(async (tx) => {
    await tx.delete(auditLogs).where(eq(auditLogs.organizationId, demoOrganization.id));
    await tx.delete(apiKeys).where(eq(apiKeys.organizationId, demoOrganization.id));
    await tx.delete(expenses).where(eq(expenses.organizationId, demoOrganization.id));
    await tx.delete(incomes).where(eq(incomes.organizationId, demoOrganization.id));
    await tx
      .delete(paymentEvents)
      .where(eq(paymentEvents.organizationId, demoOrganization.id));
    await tx
      .delete(paymentTransactions)
      .where(eq(paymentTransactions.organizationId, demoOrganization.id));
    await tx
      .delete(stockReservations)
      .where(eq(stockReservations.organizationId, demoOrganization.id));
    await tx
      .delete(loyaltyLedger)
      .where(eq(loyaltyLedger.organizationId, demoOrganization.id));
    await tx
      .delete(purchaseOrders)
      .where(eq(purchaseOrders.organizationId, demoOrganization.id));
    await tx.delete(orders).where(eq(orders.organizationId, demoOrganization.id));
    await tx
      .delete(stockTransactions)
      .where(eq(stockTransactions.organizationId, demoOrganization.id));
    await tx.delete(promotions).where(eq(promotions.organizationId, demoOrganization.id));
    await tx.delete(products).where(eq(products.organizationId, demoOrganization.id));
    await tx.delete(categories).where(eq(categories.organizationId, demoOrganization.id));
    await tx.delete(customers).where(eq(customers.organizationId, demoOrganization.id));
    await tx.delete(suppliers).where(eq(suppliers.organizationId, demoOrganization.id));
    await tx.delete(invitation).where(eq(invitation.organizationId, demoOrganization.id));
    await tx
      .delete(memberProfiles)
      .where(eq(memberProfiles.organizationId, demoOrganization.id));
    await tx.delete(departments).where(eq(departments.organizationId, demoOrganization.id));
    await tx.delete(jobRoles).where(eq(jobRoles.organizationId, demoOrganization.id));
    await tx.delete(member).where(eq(member.organizationId, demoOrganization.id));
    await tx.delete(organization).where(eq(organization.id, demoOrganization.id));

    if (userIds.length > 0) {
      await tx.delete(session).where(inArray(session.userId, userIds));
      await tx.delete(account).where(inArray(account.userId, userIds));
      await tx.delete(user).where(inArray(user.id, userIds));
    }
  });

  if (!options?.quiet) {
    console.log("Reset demo data completed");
  }
}

async function main() {
  try {
    await resetDemoData();
  } finally {
    await closeDb();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("Reset demo data failed");
    console.error(error);
    process.exit(1);
  });
}

import { randomUUID } from "node:crypto";
import { and, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { db } from "../../db";
import { expenses, incomes, orders, products, stockTransactions } from "../../db/schema";
import { resolveAccess } from "../../lib/access-control";

type CashflowSummaryInput = {
  organizationId: string;
  userId?: string;
  from?: Date;
  to?: Date;
};

type ListCashflowInput = {
  organizationId: string;
  userId?: string;
  page?: number;
  limit?: number;
};

function applyDateRange(conditions: any[], column: any, from?: Date, to?: Date) {
  if (from && to) {
    conditions.push(and(gte(column, from), lte(column, to)));
    return;
  }
  if (from) {
    conditions.push(gte(column, from));
  }
  if (to) {
    conditions.push(lte(column, to));
  }
}

export async function getCashflowSummaryService(input: CashflowSummaryInput) {
  const { organizationId, userId, from, to } = input;
  await resolveAccess(organizationId, userId, "cashflow", "view");

  const incomeConditions = [eq(incomes.organizationId, organizationId)];
  const expenseConditions = [eq(expenses.organizationId, organizationId)];
  applyDateRange(incomeConditions, incomes.createdAt, from, to);
  applyDateRange(expenseConditions, expenses.createdAt, from, to);

  const [incomeAgg, expenseAgg] = await Promise.all([
    db
      .select({
        amount: sql<number>`COALESCE(SUM(${incomes.amount}), 0)`,
      })
      .from(incomes)
      .where(and(...incomeConditions)),
    db
      .select({
        amount: sql<number>`COALESCE(SUM(${expenses.amount}), 0)`,
      })
      .from(expenses)
      .where(and(...expenseConditions)),
  ]);

  const income = Number(incomeAgg[0]?.amount ?? 0);
  const expense = Number(expenseAgg[0]?.amount ?? 0);
  const net = income - expense;

  return { income, expense, net };
}

export async function syncOrdersToIncomesService(organizationId: string, userId?: string) {
  await resolveAccess(organizationId, userId, "cashflow", "update");
  const paidOrders = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      total: orders.total,
      notes: orders.notes,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .leftJoin(
      incomes,
      and(eq(incomes.referenceId, orders.id), eq(incomes.categoryId, "orders"))
    )
    .where(
      and(
        eq(orders.organizationId, organizationId),
        eq(orders.paymentStatus, "paid"),
        isNull(incomes.id)
      )
    );

  if (paidOrders.length === 0) {
    return { syncedCount: 0, message: "No paid orders to sync" };
  }

  const records = paidOrders.map((order) => {
    const orderDate = new Date(order.createdAt);
    return {
      id: randomUUID(),
      organizationId,
      name: order.orderNumber,
      categoryId: "orders",
      referenceId: order.id,
      amount: order.total,
      expectedDate: orderDate,
      receivedDate: orderDate,
      notes: order.notes,
      createdBy: userId,
      createdAt: orderDate,
      updatedAt: orderDate,
    };
  });

  await db.insert(incomes).values(records);
  return { syncedCount: records.length, message: "Synced paid orders to incomes" };
}

export async function syncStockInToExpensesService(organizationId: string, userId?: string) {
  await resolveAccess(organizationId, userId, "cashflow", "update");
  const stockInRows = await db
    .select({
      id: stockTransactions.id,
      quantity: stockTransactions.quantity,
      notes: stockTransactions.notes,
      createdAt: stockTransactions.createdAt,
      name: products.name,
      costPrice: products.costPrice,
    })
    .from(stockTransactions)
    .innerJoin(products, eq(products.id, stockTransactions.productId))
    .leftJoin(
      expenses,
      and(
        eq(expenses.referenceId, stockTransactions.id),
        eq(expenses.categoryId, "stock_in")
      )
    )
    .where(
      and(
        eq(stockTransactions.organizationId, organizationId),
        eq(stockTransactions.type, "in"),
        eq(stockTransactions.referenceType, "manual"),
        isNull(expenses.id)
      )
    );

  const records = stockInRows
    .map((row) => {
      const amount = Math.abs(row.quantity) * (row.costPrice ?? 0);
      if (amount <= 0) {
        return null;
      }
      const date = new Date(row.createdAt);
      return {
        id: randomUUID(),
        organizationId,
        name: `Nhap kho: ${row.name}`,
        categoryId: "stock_in",
        referenceId: row.id,
        amount,
        dueDate: date,
        completedDate: date,
        notes: row.notes,
        createdBy: userId,
        createdAt: date,
        updatedAt: date,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  if (records.length > 0) {
    await db.insert(expenses).values(records);
  }

  return { syncedCount: records.length, message: "Synced stock-in transactions to expenses" };
}

export async function listIncomesService(input: ListCashflowInput) {
  const { organizationId, userId, page = 1, limit = 20 } = input;
  await resolveAccess(organizationId, userId, "cashflow", "view");
  const safePage = Number.isFinite(page) && page > 0 ? page : 1;
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, 100) : 20;
  const offset = (safePage - 1) * safeLimit;

  const data = await db.query.incomes.findMany({
    where: eq(incomes.organizationId, organizationId),
    orderBy: [desc(incomes.createdAt)],
    limit: safeLimit,
    offset,
  });

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)` })
    .from(incomes)
    .where(eq(incomes.organizationId, organizationId));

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

export async function listExpensesService(input: ListCashflowInput) {
  const { organizationId, userId, page = 1, limit = 20 } = input;
  await resolveAccess(organizationId, userId, "cashflow", "view");
  const safePage = Number.isFinite(page) && page > 0 ? page : 1;
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, 100) : 20;
  const offset = (safePage - 1) * safeLimit;

  const data = await db.query.expenses.findMany({
    where: eq(expenses.organizationId, organizationId),
    orderBy: [desc(expenses.createdAt)],
    limit: safeLimit,
    offset,
  });

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)` })
    .from(expenses)
    .where(eq(expenses.organizationId, organizationId));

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

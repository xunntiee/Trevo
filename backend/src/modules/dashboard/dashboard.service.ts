import {
  and,
  count,
  countDistinct,
  eq,
  gte,
  isNotNull,
  isNull,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { db } from "../../db";
import {
  customers,
  expenses,
  incomes,
  orderDailyMetrics,
  orderItems,
  orders,
  products,
} from "../../db/schema";
import { businessDate } from "../../lib/sql-helpers";
import {
  resolveEffectiveAccessProfile,
  type EffectiveAccessProfile,
} from "../../lib/access-control";
import { HttpError } from "../../lib/http-error";
import type { AccessScope } from "../../lib/permission-matrix";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type DashboardInput = {
  organizationId: string;
  userId?: string;
  from?: Date;
  to?: Date;
  previousFrom?: Date;
  previousTo?: Date;
};

/**
 * Resolved access scopes for the dashboard.
 * `orderScope` is guaranteed non-null (we throw 403 if missing).
 * Other scopes may be null — queries for those resources are skipped.
 */
type DashboardAccess = {
  userId: string;
  memberId: string;
  orderScope: AccessScope;
  customerScope: AccessScope | null;
  cashflowScope: AccessScope | null;
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function dateConditions(column: any, from?: Date, to?: Date) {
  const conds: any[] = [];
  if (from) conds.push(gte(column, from));
  if (to) conds.push(lte(column, to));
  return conds;
}

/** Conditions that define a "successful" (non-cancelled/refunded/returned) order. */
function successfulOrderConds() {
  return [
    ne(orders.status, "cancelled"),
    ne(orders.paymentStatus, "refunded"),
    ne(orders.shippingStatus, "returned"),
  ];
}

/**
 * When order scope is "own", limit order queries to rows the user
 * created or is assigned to. Returns [] when scope is "all".
 */
function orderOwnConds(access: DashboardAccess) {
  if (access.orderScope === "all") return [];
  const cond = or(
    eq(orders.createdBy, access.userId),
    eq(orders.assignedTo, access.memberId)
  );
  return cond ? [cond] : [];
}

/**
 * When customer scope is "own", limit customer queries to rows the user
 * created or is assigned to. Returns [] when scope is "all".
 */
function customerOwnConds(access: DashboardAccess) {
  if (!access.customerScope || access.customerScope === "all") return [];
  const cond = or(
    eq(customers.createdBy, access.userId),
    eq(customers.assignedTo, access.memberId)
  );
  return cond ? [cond] : [];
}

/**
 * Resolve the full access profile and extract dashboard-relevant scopes.
 * Throws 403 if the user lacks order:view (minimum required permission).
 */
async function resolveDashboardAccess(
  organizationId: string,
  userId: string | undefined
): Promise<DashboardAccess> {
  const profile: EffectiveAccessProfile = await resolveEffectiveAccessProfile(
    organizationId,
    userId
  );

  const orderScope = profile.scopes.order.view;
  if (!orderScope) {
    throw new HttpError(403, "Insufficient permissions");
  }

  return {
    userId: profile.userId,
    memberId: profile.memberId,
    orderScope,
    customerScope: profile.scopes.customer.view,
    cashflowScope: profile.scopes.cashflow.view,
  };
}

// ---------------------------------------------------------------------------
// 1. getDashboardSummaryService
// ---------------------------------------------------------------------------

// Fast path: when the user has org-wide scope, read pre-aggregated daily
// rollups instead of running ~10 aggregations against orders. Falls back to
// the raw path below when the user has "own" scope (because the aggregate is
// not partitioned by user).
async function computePeriodMetricsFromAggregate(
  organizationId: string,
  access: DashboardAccess,
  from?: Date,
  to?: Date
) {
  const conds = [eq(orderDailyMetrics.organizationId, organizationId)];
  if (from) conds.push(gte(orderDailyMetrics.metricDate, formatDate(from)));
  if (to) conds.push(lte(orderDailyMetrics.metricDate, formatDate(to)));

  const [aggRow] = await db
    .select({
      revenue: sql<number>`COALESCE(SUM(${orderDailyMetrics.revenue}), 0)`,
      paidRevenue: sql<number>`COALESCE(SUM(${orderDailyMetrics.paidRevenue}), 0)`,
      refundAmount: sql<number>`COALESCE(SUM(${orderDailyMetrics.refundAmount}), 0)`,
      orderCount: sql<number>`COALESCE(SUM(${orderDailyMetrics.orderCount}), 0)`,
      unitsSold: sql<number>`COALESCE(SUM(${orderDailyMetrics.unitsSold}), 0)`,
      processingOrders: sql<number>`COALESCE(SUM(${orderDailyMetrics.processingOrderCount}), 0)`,
      pendingPaymentCount: sql<number>`COALESCE(SUM(${orderDailyMetrics.pendingPaymentCount}), 0)`,
      newCustomers: sql<number>`COALESCE(SUM(${orderDailyMetrics.newCustomers}), 0)`,
      buyers: sql<number>`COALESCE(SUM(${orderDailyMetrics.buyers}), 0)`,
    })
    .from(orderDailyMetrics)
    .where(and(...conds));

  // repeatCustomers still needs cross-day cardinality, run one focused query.
  let repeatCustomers = 0;
  if (access.customerScope) {
    const orgCond = eq(orders.organizationId, organizationId);
    const dateConds = dateConditions(orders.createdAt, from, to);
    const successConds = successfulOrderConds();
    const repeatRows = await db
      .select({ customerId: orders.customerId })
      .from(orders)
      .where(
        and(orgCond, ...successConds, isNotNull(orders.customerId), ...dateConds)
      )
      .groupBy(orders.customerId)
      .having(sql`count(*) >= 2`);
    repeatCustomers = repeatRows.length;
  }

  const revenue = Number(aggRow?.revenue ?? 0);
  // Only surface customer analytics when the user has customer:view.
  const newCustomers = access.customerScope
    ? Number(aggRow?.newCustomers ?? 0)
    : 0;
  const activeCustomers = access.customerScope ? Number(aggRow?.buyers ?? 0) : 0;
  const averageCustomerSpend =
    access.customerScope && activeCustomers > 0 ? revenue / activeCustomers : 0;

  return {
    revenue,
    orderCount: Number(aggRow?.orderCount ?? 0),
    unitsSold: Number(aggRow?.unitsSold ?? 0),
    newCustomers,
    processingOrders: Number(aggRow?.processingOrders ?? 0),
    paidRevenue: Number(aggRow?.paidRevenue ?? 0),
    refundAmount: Number(aggRow?.refundAmount ?? 0),
    pendingPaymentCount: Number(aggRow?.pendingPaymentCount ?? 0),
    activeCustomers,
    repeatCustomers,
    averageCustomerSpend,
  };
}

function formatDate(value: Date) {
  return value.toISOString().slice(0, 10);
}

async function computePeriodMetrics(
  organizationId: string,
  access: DashboardAccess,
  from?: Date,
  to?: Date
) {
  if (access.orderScope === "all") {
    return computePeriodMetricsFromAggregate(organizationId, access, from, to);
  }

  const orgCond = eq(orders.organizationId, organizationId);
  const dateConds = dateConditions(orders.createdAt, from, to);
  const successConds = successfulOrderConds();
  const ownConds = orderOwnConds(access);
  const orderDayExpr = businessDate(orders.createdAt);
  const customerDayExpr = businessDate(customers.createdAt);
  const incomeDayExpr = businessDate(incomes.createdAt);
  const expenseDayExpr = businessDate(expenses.createdAt);

  const [
    revenueRow,
    orderCountRow,
    unitsSoldRow,
    newCustomersRow,
    processingOrdersRow,
    paidRevenueRow,
    refundAmountRow,
    pendingPaymentCountRow,
    activeCustomersRow,
    repeatCustomersRows,
  ] = await Promise.all([
    // revenue
    db
      .select({ value: sql<number>`COALESCE(SUM(${orders.total}), 0)` })
      .from(orders)
      .where(and(orgCond, ...successConds, ...ownConds, ...dateConds)),

    // orderCount
    db
      .select({ value: count() })
      .from(orders)
      .where(and(orgCond, ...ownConds, ...dateConds)),

    // unitsSold
    db
      .select({
        value: sql<number>`COALESCE(SUM(${orderItems.quantity}), 0)`,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(orgCond, ...successConds, ...ownConds, ...dateConds)),

    // newCustomers — only if user has customer:view
    access.customerScope
      ? db
          .select({ value: count() })
          .from(customers)
          .where(
            and(
              eq(customers.organizationId, organizationId),
              ...customerOwnConds(access),
              ...dateConditions(customers.createdAt, from, to)
            )
          )
      : Promise.resolve([{ value: 0 }]),

    // processingOrders
    db
      .select({ value: count() })
      .from(orders)
      .where(
        and(
          orgCond,
          ne(orders.status, "completed"),
          ne(orders.status, "cancelled"),
          ne(orders.shippingStatus, "completed"),
          ...ownConds,
          ...dateConds
        )
      ),

    // paidRevenue
    db
      .select({ value: sql<number>`COALESCE(SUM(${orders.total}), 0)` })
      .from(orders)
      .where(
        and(
          orgCond,
          eq(orders.paymentStatus, "paid"),
          ...successConds,
          ...ownConds,
          ...dateConds
        )
      ),

    // refundAmount
    db
      .select({ value: sql<number>`COALESCE(SUM(${orders.total}), 0)` })
      .from(orders)
      .where(
        and(
          orgCond,
          sql`(${orders.paymentStatus} = 'refunded' OR ${orders.status} = 'cancelled' OR ${orders.shippingStatus} = 'returned')`,
          ...ownConds,
          ...dateConds
        )
      ),

    // pendingPaymentCount
    db
      .select({ value: count() })
      .from(orders)
      .where(
        and(orgCond, eq(orders.paymentStatus, "pending"), ...ownConds, ...dateConds)
      ),

    // activeCustomers (distinct customerIds from user's accessible orders)
    // Requires customer:view — these are customer analytics
    access.customerScope
      ? db
          .select({ value: countDistinct(orders.customerId) })
          .from(orders)
          .where(
            and(
              orgCond,
              ...successConds,
              isNotNull(orders.customerId),
              ...ownConds,
              ...dateConds
            )
          )
      : Promise.resolve([{ value: 0 }]),

    // repeatCustomers — subquery: customerId with >= 2 orders
    // Requires customer:view — these are customer analytics
    access.customerScope
      ? db
          .select({ customerId: orders.customerId })
          .from(orders)
          .where(
            and(
              orgCond,
              ...successConds,
              isNotNull(orders.customerId),
              ...ownConds,
              ...dateConds
            )
          )
          .groupBy(orders.customerId)
          .having(sql`count(*) >= 2`)
      : Promise.resolve([]),
  ]);

  const revenue = Number(revenueRow[0]?.value ?? 0);
  const orderCount = Number(orderCountRow[0]?.value ?? 0);
  const unitsSold = Number(unitsSoldRow[0]?.value ?? 0);
  const newCustomers = Number(newCustomersRow[0]?.value ?? 0);
  const processingOrders = Number(processingOrdersRow[0]?.value ?? 0);
  const paidRevenue = Number(paidRevenueRow[0]?.value ?? 0);
  const refundAmount = Number(refundAmountRow[0]?.value ?? 0);
  const pendingPaymentCount = Number(pendingPaymentCountRow[0]?.value ?? 0);
  const activeCustomers = Number(activeCustomersRow[0]?.value ?? 0);
  const repeatCustomers = repeatCustomersRows.length;
  // averageCustomerSpend is a customer analytic — zero when no customer:view
  const averageCustomerSpend =
    access.customerScope && activeCustomers > 0 ? revenue / activeCustomers : 0;

  return {
    revenue,
    orderCount,
    unitsSold,
    newCustomers,
    processingOrders,
    paidRevenue,
    refundAmount,
    pendingPaymentCount,
    activeCustomers,
    repeatCustomers,
    averageCustomerSpend,
  };
}

async function computeCashflow(
  organizationId: string,
  access: DashboardAccess,
  from?: Date,
  to?: Date
) {
  // If user lacks cashflow:view, return zeroes
  if (!access.cashflowScope) {
    return { income: 0, expense: 0, net: 0 };
  }

  // Fast path: cashflow totals are already aggregated per-day in
  // order_daily_metrics.cash_in / cash_out.
  const conds = [eq(orderDailyMetrics.organizationId, organizationId)];
  if (from) conds.push(gte(orderDailyMetrics.metricDate, formatDate(from)));
  if (to) conds.push(lte(orderDailyMetrics.metricDate, formatDate(to)));

  const [aggRow] = await db
    .select({
      income: sql<number>`COALESCE(SUM(${orderDailyMetrics.cashIn}), 0)`,
      expense: sql<number>`COALESCE(SUM(${orderDailyMetrics.cashOut}), 0)`,
    })
    .from(orderDailyMetrics)
    .where(and(...conds));

  const income = Number(aggRow?.income ?? 0);
  const expense = Number(aggRow?.expense ?? 0);
  return { income, expense, net: income - expense };
}

export async function getDashboardSummaryService(input: DashboardInput) {
  const { organizationId, userId, from, to, previousFrom, previousTo } = input;
  const access = await resolveDashboardAccess(organizationId, userId);

  const [current, previous, cashflowCurrent, cashflowPrevious] =
    await Promise.all([
      computePeriodMetrics(organizationId, access, from, to),
      computePeriodMetrics(organizationId, access, previousFrom, previousTo),
      computeCashflow(organizationId, access, from, to),
      computeCashflow(organizationId, access, previousFrom, previousTo),
    ]);

  return {
    current,
    previous,
    cashflow: {
      current: cashflowCurrent,
      previous: cashflowPrevious,
    },
  };
}

// ---------------------------------------------------------------------------
// 2. getDashboardTopCustomersService
// ---------------------------------------------------------------------------

export async function getDashboardTopCustomersService(input: DashboardInput) {
  const { organizationId, userId, from, to } = input;
  const profile = await resolveEffectiveAccessProfile(organizationId, userId);

  const customerScope = profile.scopes.customer.view;
  if (!customerScope) {
    throw new HttpError(403, "Insufficient permissions");
  }

  // This endpoint derives revenue and order counts from the orders table.
  // Require order:view — never fall back to "all".
  const orderScope = profile.scopes.order.view;
  if (!orderScope) {
    throw new HttpError(403, "Insufficient permissions");
  }

  const access: DashboardAccess = {
    userId: profile.userId,
    memberId: profile.memberId,
    orderScope,
    customerScope,
    cashflowScope: profile.scopes.cashflow.view,
  };

  const orgCond = eq(orders.organizationId, organizationId);
  const dateConds = dateConditions(orders.createdAt, from, to);
  const successConds = successfulOrderConds();
  const ownConds = orderOwnConds(access);
  const custOwnConds = customerOwnConds(access);

  const rows = await db
    .select({
      key: orders.customerId,
      name: customers.name,
      revenue: sql<number>`COALESCE(SUM(${orders.total}), 0)`,
      orders: count(),
    })
    .from(orders)
    .innerJoin(customers, eq(customers.id, orders.customerId))
    .where(
      and(
        orgCond,
        ...successConds,
        isNotNull(orders.customerId),
        ...ownConds,
        ...custOwnConds,
        ...dateConds
      )
    )
    .groupBy(orders.customerId, customers.name)
    .orderBy(sql`COALESCE(SUM(${orders.total}), 0) DESC`)
    .limit(5);

  return rows.map((r) => ({
    key: r.key,
    name: r.name,
    revenue: Number(r.revenue),
    orders: Number(r.orders),
  }));
}

// ---------------------------------------------------------------------------
// 3. getDashboardTopProductsService
// ---------------------------------------------------------------------------

export async function getDashboardTopProductsService(input: DashboardInput) {
  const { organizationId, userId, from, to } = input;
  const profile = await resolveEffectiveAccessProfile(organizationId, userId);

  const productScope = profile.scopes.product.view;
  if (!productScope) {
    throw new HttpError(403, "Insufficient permissions");
  }

  // This endpoint derives quantity and revenue from orders/orderItems.
  // Require order:view — never fall back to "all".
  const orderScope = profile.scopes.order.view;
  if (!orderScope) {
    throw new HttpError(403, "Insufficient permissions");
  }

  const access: DashboardAccess = {
    userId: profile.userId,
    memberId: profile.memberId,
    orderScope,
    customerScope: profile.scopes.customer.view,
    cashflowScope: profile.scopes.cashflow.view,
  };

  const orgCond = eq(orders.organizationId, organizationId);
  const dateConds = dateConditions(orders.createdAt, from, to);
  const successConds = successfulOrderConds();
  const ownConds = orderOwnConds(access);

  const rows = await db
    .select({
      key: orderItems.productId,
      name: orderItems.productName,
      quantity: sql<number>`COALESCE(SUM(${orderItems.quantity}), 0)`,
      revenue: sql<number>`COALESCE(SUM(${orderItems.subtotal}), 0)`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(orgCond, ...successConds, ...ownConds, ...dateConds))
    .groupBy(orderItems.productId, orderItems.productName)
    .orderBy(sql`COALESCE(SUM(${orderItems.quantity}), 0) DESC`)
    .limit(5);

  return rows.map((r) => ({
    key: r.key,
    name: r.name,
    quantity: Number(r.quantity),
    revenue: Number(r.revenue),
  }));
}

// ---------------------------------------------------------------------------
// 4. getDashboardChartService
// ---------------------------------------------------------------------------

export async function getDashboardChartService(input: DashboardInput) {
  const { organizationId, userId, from, to } = input;
  const access = await resolveDashboardAccess(organizationId, userId);

  // If no date range, return empty
  if (!from || !to) return [];

  const orgCond = eq(orders.organizationId, organizationId);
  const dateConds = dateConditions(orders.createdAt, from, to);
  const successConds = successfulOrderConds();
  const ownConds = orderOwnConds(access);
  const orderDayExpr = businessDate(orders.createdAt);
  const customerDayExpr = businessDate(customers.createdAt);
  const incomeDayExpr = businessDate(incomes.createdAt);
  const expenseDayExpr = businessDate(expenses.createdAt);
  // Keep positional GROUP BY here. Drizzle was previously re-rendering the
  // businessDate(...) expression differently between SELECT and GROUP BY for
  // some queries, which caused runtime failures on /dashboard/chart.
  const groupBySelectedDateColumn = sql.raw("1");

  // Parallel: revenue/orders per day, new customers per day, cashflow in/out per day, cost data
  const [
    orderDailyRows,
    customerDailyRows,
    cashInRows,
    cashOutRows,
    buyerDailyRows,
    costDailyRows,
  ] = await Promise.all([
    // revenue & orders per day from successful orders
    db
      .select({
        date: orderDayExpr,
        revenue: sql<number>`COALESCE(SUM(${orders.total}), 0)`,
        orders: count(),
      })
      .from(orders)
      .where(and(orgCond, ...successConds, ...ownConds, ...dateConds))
      .groupBy(groupBySelectedDateColumn),

    // new customers per day — only if user has customer:view
    access.customerScope
      ? db
          .select({
            date: customerDayExpr,
            newCustomers: count(),
          })
          .from(customers)
          .where(
            and(
              eq(customers.organizationId, organizationId),
              ...customerOwnConds(access),
              ...dateConditions(customers.createdAt, from, to)
            )
          )
          .groupBy(groupBySelectedDateColumn)
      : Promise.resolve([]),

    // cashIn from incomes — only if user has cashflow:view
    access.cashflowScope
      ? db
          .select({
            date: incomeDayExpr,
            cashIn: sql<number>`COALESCE(SUM(${incomes.amount}), 0)`,
          })
          .from(incomes)
          .where(
            and(
              eq(incomes.organizationId, organizationId),
              ...dateConditions(incomes.createdAt, from, to)
            )
          )
          .groupBy(groupBySelectedDateColumn)
      : Promise.resolve([]),

    // cashOut from expenses — only if user has cashflow:view
    access.cashflowScope
      ? db
          .select({
            date: expenseDayExpr,
            cashOut: sql<number>`COALESCE(SUM(${expenses.amount}), 0)`,
          })
          .from(expenses)
          .where(
            and(
              eq(expenses.organizationId, organizationId),
              ...dateConditions(expenses.createdAt, from, to)
            )
          )
          .groupBy(groupBySelectedDateColumn)
      : Promise.resolve([]),

    // distinct buyers per day — requires customer:view (customer analytics)
    access.customerScope
      ? db
          .select({
            date: orderDayExpr,
            buyers: countDistinct(orders.customerId),
          })
          .from(orders)
          .where(
            and(
              orgCond,
              ...successConds,
              isNotNull(orders.customerId),
              ...ownConds,
              ...dateConds
            )
          )
          .groupBy(groupBySelectedDateColumn)
      : Promise.resolve([]),

    // cost per day: SUM(oi.quantity * p.costPrice) grouped by order date
    db
      .select({
        date: orderDayExpr,
        cost: sql<number>`COALESCE(SUM(${orderItems.quantity} * ${products.costPrice}), 0)`,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .innerJoin(products, eq(products.id, orderItems.productId))
      .where(and(orgCond, ...successConds, ...ownConds, ...dateConds))
      .groupBy(groupBySelectedDateColumn),
  ]);

  // Build lookup maps keyed by date string (YYYY-MM-DD)
  const orderMap = new Map(
    orderDailyRows.map((r) => [
      String(r.date),
      { revenue: Number(r.revenue), orders: Number(r.orders) },
    ])
  );
  const customerMap = new Map(
    customerDailyRows.map((r: any) => [
      String(r.date),
      Number(r.newCustomers),
    ])
  );
  const cashInMap = new Map(
    cashInRows.map((r: any) => [String(r.date), Number(r.cashIn)])
  );
  const cashOutMap = new Map(
    cashOutRows.map((r: any) => [String(r.date), Number(r.cashOut)])
  );
  const buyerMap = new Map(
    buyerDailyRows.map((r) => [String(r.date), Number(r.buyers)])
  );
  const costMap = new Map(
    costDailyRows.map((r) => [String(r.date), Number(r.cost)])
  );

  // Generate one row per day in the range
  const result: Array<{
    date: string;
    revenue: number;
    profit: number;
    orders: number;
    newCustomers: number;
    cashIn: number;
    cashOut: number;
    cashNet: number;
    buyers: number;
  }> = [];

  const cursor = new Date(from);
  cursor.setUTCHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setUTCHours(23, 59, 59, 999);

  while (cursor <= end) {
    const dateStr = cursor.toISOString().slice(0, 10);
    const orderData = orderMap.get(dateStr) ?? { revenue: 0, orders: 0 };
    const cost = costMap.get(dateStr) ?? 0;
    const cashIn = cashInMap.get(dateStr) ?? 0;
    const cashOut = cashOutMap.get(dateStr) ?? 0;

    result.push({
      date: dateStr,
      revenue: orderData.revenue,
      profit: orderData.revenue - cost,
      orders: orderData.orders,
      newCustomers: customerMap.get(dateStr) ?? 0,
      cashIn,
      cashOut,
      cashNet: cashIn - cashOut,
      buyers: buyerMap.get(dateStr) ?? 0,
    });

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return result;
}

// ---------------------------------------------------------------------------
// 5. getDashboardStockRiskService
// ---------------------------------------------------------------------------

export async function getDashboardStockRiskService(input: DashboardInput) {
  const { organizationId, userId } = input;
  const profile = await resolveEffectiveAccessProfile(organizationId, userId);

  if (!profile.scopes.stock.view) {
    throw new HttpError(403, "Insufficient permissions");
  }

  const rows = await db
    .select({
      id: products.id,
      name: products.name,
      currentStock: products.currentStock,
      reorderPoint: products.reorderPoint,
      lowStockThreshold: products.lowStockThreshold,
    })
    .from(products)
    .where(
      and(
        eq(products.organizationId, organizationId),
        eq(products.isActive, true),
        isNull(products.deletedAt),
        isNotNull(products.reorderPoint),
        sql`${products.currentStock} <= ${products.reorderPoint}`
      )
    )
    .orderBy(sql`${products.currentStock} - ${products.reorderPoint} ASC`)
    .limit(10);

  return rows;
}

import postgres from "postgres";

async function main() {
  const sql = postgres("postgresql://trevo:tienbeo1812@localhost:15433/trevo_db");
  const orgId = "8r0GiqERrVznccS3Nlggh5dEGwQJg3QV";
  const dateLiteral = "2026-06-07";
  const tz = "Asia/Ho_Chi_Minh";

  try {
    console.log("Refreshing daily metrics for organization", orgId, "and date", dateLiteral);
    
    await sql`
      WITH
        day_orders AS (
          SELECT *
          FROM orders
          WHERE organization_id = ${orgId}
            AND date(created_at AT TIME ZONE ${tz}) = ${dateLiteral}::date
        ),
        successful_orders AS (
          SELECT *
          FROM day_orders
          WHERE status <> 'cancelled'
            AND payment_status <> 'refunded'
            AND shipping_status <> 'returned'
        ),
        order_stats AS (
          SELECT
            COUNT(*)::int AS order_count,
            COALESCE(SUM(CASE
              WHEN status <> 'cancelled'
                AND payment_status <> 'refunded'
                AND shipping_status <> 'returned'
              THEN total ELSE 0 END), 0)::bigint AS revenue,
            COALESCE(SUM(CASE
              WHEN payment_status = 'paid'
                AND status <> 'cancelled'
                AND payment_status <> 'refunded'
                AND shipping_status <> 'returned'
              THEN total ELSE 0 END), 0)::bigint AS paid_revenue,
            COALESCE(SUM(CASE
              WHEN payment_status = 'refunded'
                OR status = 'cancelled'
                OR shipping_status = 'returned'
              THEN total ELSE 0 END), 0)::bigint AS refund_amount,
            COUNT(*) FILTER (WHERE payment_status = 'pending')::int AS pending_payment_count,
            COUNT(*) FILTER (
              WHERE status <> 'completed'
                AND status <> 'cancelled'
                AND shipping_status <> 'completed'
            )::int AS processing_order_count,
            COUNT(DISTINCT customer_id) FILTER (
              WHERE customer_id IS NOT NULL
                AND status <> 'cancelled'
                AND payment_status <> 'refunded'
                AND shipping_status <> 'returned'
            )::int AS buyers
          FROM day_orders
        ),
        item_stats AS (
          SELECT
            COALESCE(SUM(oi.quantity), 0)::int AS units_sold,
            COALESCE(SUM(oi.quantity * p.cost_price), 0)::bigint AS cost_amount
          FROM order_items oi
          INNER JOIN successful_orders so ON so.id = oi.order_id
          INNER JOIN products p ON p.id = oi.product_id
        ),
        customer_stats AS (
          SELECT COUNT(*)::int AS new_customers
          FROM customers
          WHERE organization_id = ${orgId}
            AND date(created_at AT TIME ZONE ${tz}) = ${dateLiteral}::date
        ),
        income_stats AS (
          SELECT COALESCE(SUM(amount), 0)::bigint AS cash_in
          FROM incomes
          WHERE organization_id = ${orgId}
            AND date(created_at AT TIME ZONE ${tz}) = ${dateLiteral}::date
        ),
        expense_stats AS (
          SELECT COALESCE(SUM(amount), 0)::bigint AS cash_out
          FROM expenses
          WHERE organization_id = ${orgId}
            AND date(created_at AT TIME ZONE ${tz}) = ${dateLiteral}::date
        )
      INSERT INTO order_daily_metrics (
        organization_id, metric_date,
        order_count, units_sold, revenue, paid_revenue, refund_amount, cost_amount,
        pending_payment_count, processing_order_count,
        new_customers, buyers, cash_in, cash_out, updated_at
      )
      SELECT
        ${orgId}, ${dateLiteral}::date,
        order_stats.order_count, item_stats.units_sold, order_stats.revenue,
        order_stats.paid_revenue, order_stats.refund_amount, item_stats.cost_amount,
        order_stats.pending_payment_count, order_stats.processing_order_count,
        customer_stats.new_customers, order_stats.buyers,
        income_stats.cash_in, expense_stats.cash_out, now()
      FROM order_stats, item_stats, customer_stats, income_stats, expense_stats
      ON CONFLICT (organization_id, metric_date) DO UPDATE SET
        order_count = EXCLUDED.order_count,
        units_sold = EXCLUDED.units_sold,
        revenue = EXCLUDED.revenue,
        paid_revenue = EXCLUDED.paid_revenue,
        refund_amount = EXCLUDED.refund_amount,
        cost_amount = EXCLUDED.cost_amount,
        pending_payment_count = EXCLUDED.pending_payment_count,
        processing_order_count = EXCLUDED.processing_order_count,
        new_customers = EXCLUDED.new_customers,
        buyers = EXCLUDED.buyers,
        cash_in = EXCLUDED.cash_in,
        cash_out = EXCLUDED.cash_out,
        updated_at = now()
    `;

    console.log("Daily metrics refreshed successfully!");

    const dailyMetrics = await sql`
      SELECT metric_date, revenue, cash_in, cash_out, order_count, cost_amount 
      FROM order_daily_metrics 
      WHERE organization_id = ${orgId}
      ORDER BY metric_date DESC LIMIT 5
    `;
    console.log("Updated Daily Metrics Table:");
    console.table(dailyMetrics);

    const categories = await sql`
      SELECT id, name FROM categories WHERE organization_id = ${orgId}
    `;
    console.log("Categories for Nexis:");
    console.table(categories);

  } catch (err) {
    console.error("Database query failed:", err.message);
  } finally {
    await sql.end();
  }
}

main();

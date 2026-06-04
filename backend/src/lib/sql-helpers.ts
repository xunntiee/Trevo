import { sql, type SQL } from "drizzle-orm";
import { env } from "../config/env";

/**
 * Truncate timestamp về ngày trong business timezone (default `Asia/Ho_Chi_Minh`).
 *
 * Trong Postgres, `timestamp with time zone` lưu UTC. `DATE(ts)` mặc định trả
 * về ngày trong session TZ — không an toàn vì:
 *   - postgres container default UTC
 *   - app server có thể chạy ở TZ khác
 *
 * Dùng helper này ở mọi aggregation per-day để báo cáo theo "ngày kinh doanh"
 * của user, không phải ngày UTC.
 *
 * @example
 *   db.select({
 *     date: businessDate(orders.createdAt),
 *     revenue: sql<number>`SUM(${orders.total})`
 *   })
 *   .from(orders)
 *   .groupBy(businessDate(orders.createdAt))
 */
export function businessDate(column: SQL | unknown): SQL<string> {
  return sql<string>`date(${column} AT TIME ZONE ${env.BUSINESS_TIMEZONE})`;
}

/**
 * Equality check: column's day-in-business-TZ equals a given date literal.
 *
 * @example
 *   sql`... WHERE ${dayEquals(orders.createdAt, '2026-06-04')}`
 */
export function dayEquals(column: SQL | unknown, dateLiteral: string): SQL {
  return sql`date(${column} AT TIME ZONE ${env.BUSINESS_TIMEZONE}) = ${dateLiteral}::date`;
}

-- Denormalized daily rollup of orders/cashflow/customer metrics per org.
-- Dashboard reads from this table instead of running ~26 aggregate queries
-- per load. Refreshed eagerly on order mutations.

CREATE TABLE "order_daily_metrics" (
  "organization_id" text NOT NULL REFERENCES "organization"("id") ON DELETE CASCADE,
  "metric_date" date NOT NULL,
  "order_count" integer NOT NULL DEFAULT 0,
  "units_sold" integer NOT NULL DEFAULT 0,
  "revenue" bigint NOT NULL DEFAULT 0,
  "paid_revenue" bigint NOT NULL DEFAULT 0,
  "refund_amount" bigint NOT NULL DEFAULT 0,
  "cost_amount" bigint NOT NULL DEFAULT 0,
  "pending_payment_count" integer NOT NULL DEFAULT 0,
  "processing_order_count" integer NOT NULL DEFAULT 0,
  "new_customers" integer NOT NULL DEFAULT 0,
  "buyers" integer NOT NULL DEFAULT 0,
  "cash_in" bigint NOT NULL DEFAULT 0,
  "cash_out" bigint NOT NULL DEFAULT 0,
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("organization_id", "metric_date")
);

CREATE INDEX "order_daily_metrics_date_idx" ON "order_daily_metrics" ("metric_date");

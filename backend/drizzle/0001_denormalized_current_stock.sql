ALTER TABLE "products"
ADD COLUMN "current_stock" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
UPDATE "products"
SET "current_stock" = COALESCE(stock_totals.total_quantity, 0)
FROM (
  SELECT
    "product_id",
    SUM("quantity") AS "total_quantity"
  FROM "stock_transactions"
  GROUP BY "product_id"
) AS stock_totals
WHERE "products"."id" = stock_totals."product_id";

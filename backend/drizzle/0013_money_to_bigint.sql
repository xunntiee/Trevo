-- Convert money columns from double precision to bigint (whole VND).
-- USING round(...)::bigint coerces any legacy fractional values to the
-- nearest integer at migration time. After this migration, application
-- code is expected to only insert integer values.

ALTER TABLE "promotions"
  ALTER COLUMN "discount_value" TYPE bigint USING round("discount_value")::bigint,
  ALTER COLUMN "min_order_subtotal" TYPE bigint USING round("min_order_subtotal")::bigint,
  ALTER COLUMN "max_discount_amount" TYPE bigint USING round("max_discount_amount")::bigint;

ALTER TABLE "products"
  ALTER COLUMN "sale_price" TYPE bigint USING round("sale_price")::bigint,
  ALTER COLUMN "list_price" TYPE bigint USING round("list_price")::bigint,
  ALTER COLUMN "current_selling_price" TYPE bigint USING round("current_selling_price")::bigint,
  ALTER COLUMN "compare_at_price" TYPE bigint USING round("compare_at_price")::bigint,
  ALTER COLUMN "promo_price" TYPE bigint USING round("promo_price")::bigint,
  ALTER COLUMN "cost_price" TYPE bigint USING round("cost_price")::bigint;

ALTER TABLE "purchase_orders"
  ALTER COLUMN "total_cost" TYPE bigint USING round("total_cost")::bigint;

ALTER TABLE "purchase_order_items"
  ALTER COLUMN "unit_cost" TYPE bigint USING round("unit_cost")::bigint,
  ALTER COLUMN "subtotal" TYPE bigint USING round("subtotal")::bigint;

ALTER TABLE "customers"
  ALTER COLUMN "credit_limit" TYPE bigint USING round("credit_limit")::bigint,
  ALTER COLUMN "current_debt" TYPE bigint USING round("current_debt")::bigint;

ALTER TABLE "orders"
  ALTER COLUMN "subtotal" TYPE bigint USING round("subtotal")::bigint,
  ALTER COLUMN "discount_amount" TYPE bigint USING round("discount_amount")::bigint,
  ALTER COLUMN "item_discount_total" TYPE bigint USING round("item_discount_total")::bigint,
  ALTER COLUMN "tax_total" TYPE bigint USING round("tax_total")::bigint,
  ALTER COLUMN "shipping_fee" TYPE bigint USING round("shipping_fee")::bigint,
  ALTER COLUMN "total" TYPE bigint USING round("total")::bigint;

ALTER TABLE "order_items"
  ALTER COLUMN "unit_price" TYPE bigint USING round("unit_price")::bigint,
  ALTER COLUMN "list_price" TYPE bigint USING round("list_price")::bigint,
  ALTER COLUMN "selling_price" TYPE bigint USING round("selling_price")::bigint,
  ALTER COLUMN "discount_amount" TYPE bigint USING round("discount_amount")::bigint,
  ALTER COLUMN "tax_amount" TYPE bigint USING round("tax_amount")::bigint,
  ALTER COLUMN "subtotal" TYPE bigint USING round("subtotal")::bigint;

ALTER TABLE "payment_transactions"
  ALTER COLUMN "amount" TYPE bigint USING round("amount")::bigint;

ALTER TABLE "incomes"
  ALTER COLUMN "amount" TYPE bigint USING round("amount")::bigint;

ALTER TABLE "expenses"
  ALTER COLUMN "amount" TYPE bigint USING round("amount")::bigint;

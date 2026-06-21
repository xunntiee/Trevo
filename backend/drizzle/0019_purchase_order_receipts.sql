ALTER TABLE "purchase_orders"
ADD COLUMN IF NOT EXISTS "ordered_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "purchase_order_items"
ADD COLUMN IF NOT EXISTS "received_quantity" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
UPDATE "purchase_orders"
SET "ordered_at" = COALESCE("ordered_at", "created_at")
WHERE "status" IN ('ordered', 'partially_received', 'received');
--> statement-breakpoint
UPDATE "purchase_order_items" AS poi
SET "received_quantity" = poi."quantity"
FROM "purchase_orders" AS po
WHERE poi."purchase_order_id" = po."id"
  AND po."status" = 'received'
  AND poi."received_quantity" <> poi."quantity";

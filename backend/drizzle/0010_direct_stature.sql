ALTER TABLE "products" RENAME COLUMN "supplier_ref" TO "supplier_id";
--> statement-breakpoint
UPDATE "products" AS "p"
SET "supplier_id" = NULL
WHERE "supplier_id" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM "suppliers" AS "s"
    WHERE "s"."id" = "p"."supplier_id"
  );
--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_supplier_id_suppliers_id_fk"
FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "products_supplier_id_idx" ON "products" USING btree ("supplier_id");

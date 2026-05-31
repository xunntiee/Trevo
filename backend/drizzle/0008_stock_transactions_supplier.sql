ALTER TABLE "stock_transactions" ADD COLUMN "supplier_id" text;
--> statement-breakpoint
ALTER TABLE "stock_transactions" ADD CONSTRAINT "stock_transactions_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "stock_tx_supplier_id_idx" ON "stock_transactions" USING btree ("supplier_id");

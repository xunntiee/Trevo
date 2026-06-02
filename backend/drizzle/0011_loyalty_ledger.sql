CREATE TABLE "loyalty_ledger" (
  "id" text PRIMARY KEY NOT NULL,
  "organization_id" text NOT NULL,
  "customer_id" text NOT NULL,
  "entry_type" text NOT NULL,
  "reference_type" text,
  "reference_id" text,
  "points" integer NOT NULL,
  "balance_after" integer DEFAULT 0 NOT NULL,
  "note" text,
  "created_by" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "loyalty_ledger" ADD CONSTRAINT "loyalty_ledger_organization_id_organization_id_fk"
FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "loyalty_ledger" ADD CONSTRAINT "loyalty_ledger_customer_id_customers_id_fk"
FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "loyalty_ledger" ADD CONSTRAINT "loyalty_ledger_created_by_user_id_fk"
FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "loyalty_ledger_organization_id_idx" ON "loyalty_ledger" USING btree ("organization_id");
--> statement-breakpoint
CREATE INDEX "loyalty_ledger_customer_id_idx" ON "loyalty_ledger" USING btree ("customer_id");
--> statement-breakpoint
CREATE INDEX "loyalty_ledger_entry_type_idx" ON "loyalty_ledger" USING btree ("entry_type");
--> statement-breakpoint
CREATE INDEX "loyalty_ledger_reference_idx" ON "loyalty_ledger" USING btree ("reference_type","reference_id");

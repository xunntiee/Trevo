CREATE TABLE "receivables" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"order_id" text,
	"document_code" text NOT NULL,
	"document_date" timestamp with time zone NOT NULL,
	"due_date" timestamp with time zone NOT NULL,
	"currency" text DEFAULT 'VND' NOT NULL,
	"total_amount" bigint DEFAULT 0 NOT NULL,
	"paid_amount" bigint DEFAULT 0 NOT NULL,
	"outstanding_amount" bigint DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'unpaid' NOT NULL,
	"notes" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payables" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"supplier_id" text NOT NULL,
	"purchase_order_id" text,
	"document_code" text NOT NULL,
	"document_date" timestamp with time zone NOT NULL,
	"due_date" timestamp with time zone NOT NULL,
	"currency" text DEFAULT 'VND' NOT NULL,
	"total_amount" bigint DEFAULT 0 NOT NULL,
	"paid_amount" bigint DEFAULT 0 NOT NULL,
	"outstanding_amount" bigint DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'unpaid' NOT NULL,
	"notes" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "receivables" ADD CONSTRAINT "receivables_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "receivables" ADD CONSTRAINT "receivables_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "receivables" ADD CONSTRAINT "receivables_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "receivables" ADD CONSTRAINT "receivables_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "payables" ADD CONSTRAINT "payables_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "payables" ADD CONSTRAINT "payables_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "payables" ADD CONSTRAINT "payables_purchase_order_id_purchase_orders_id_fk" FOREIGN KEY ("purchase_order_id") REFERENCES "public"."purchase_orders"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "payables" ADD CONSTRAINT "payables_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "receivables_organization_id_idx" ON "receivables" USING btree ("organization_id");
--> statement-breakpoint
CREATE INDEX "receivables_customer_id_idx" ON "receivables" USING btree ("customer_id");
--> statement-breakpoint
CREATE INDEX "receivables_order_id_idx" ON "receivables" USING btree ("order_id");
--> statement-breakpoint
CREATE INDEX "receivables_status_idx" ON "receivables" USING btree ("status");
--> statement-breakpoint
CREATE INDEX "receivables_due_date_idx" ON "receivables" USING btree ("due_date");
--> statement-breakpoint
CREATE UNIQUE INDEX "receivables_org_order_uidx" ON "receivables" USING btree ("organization_id","order_id");
--> statement-breakpoint
CREATE INDEX "payables_organization_id_idx" ON "payables" USING btree ("organization_id");
--> statement-breakpoint
CREATE INDEX "payables_supplier_id_idx" ON "payables" USING btree ("supplier_id");
--> statement-breakpoint
CREATE INDEX "payables_purchase_order_id_idx" ON "payables" USING btree ("purchase_order_id");
--> statement-breakpoint
CREATE INDEX "payables_status_idx" ON "payables" USING btree ("status");
--> statement-breakpoint
CREATE INDEX "payables_due_date_idx" ON "payables" USING btree ("due_date");
--> statement-breakpoint
CREATE UNIQUE INDEX "payables_org_purchase_order_uidx" ON "payables" USING btree ("organization_id","purchase_order_id");

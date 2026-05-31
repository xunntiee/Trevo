CREATE TABLE "promotions" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"discount_type" text DEFAULT 'percentage' NOT NULL,
	"discount_value" double precision DEFAULT 0 NOT NULL,
	"min_order_subtotal" double precision DEFAULT 0 NOT NULL,
	"max_discount_amount" double precision,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"usage_limit" integer,
	"used_count" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by" text,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "promotion_code" text;
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "promotion_name" text;
--> statement-breakpoint
CREATE INDEX "promotions_organization_id_idx" ON "promotions" USING btree ("organization_id");
--> statement-breakpoint
CREATE INDEX "promotions_code_idx" ON "promotions" USING btree ("code");
--> statement-breakpoint
CREATE INDEX "promotions_name_idx" ON "promotions" USING btree ("name");
--> statement-breakpoint
CREATE INDEX "promotions_active_idx" ON "promotions" USING btree ("is_active");
--> statement-breakpoint
CREATE UNIQUE INDEX "promotions_org_code_uidx" ON "promotions" USING btree ("organization_id","code");

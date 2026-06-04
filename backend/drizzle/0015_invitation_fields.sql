ALTER TABLE "invitation"
  ADD COLUMN IF NOT EXISTS "team_id" text;
--> statement-breakpoint

ALTER TABLE "invitation"
  ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now();
--> statement-breakpoint

UPDATE "invitation"
SET "created_at" = now()
WHERE "created_at" IS NULL;
--> statement-breakpoint

ALTER TABLE "invitation"
  ALTER COLUMN "created_at" SET NOT NULL;

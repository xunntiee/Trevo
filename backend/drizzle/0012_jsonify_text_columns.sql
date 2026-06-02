-- Convert TEXT-stored JSON columns to JSONB.
-- Each USING clause coerces existing text payloads through to jsonb; rows that
-- contain invalid JSON (e.g. unmigrated legacy values) fall back to NULL so
-- the ALTER does not abort the whole migration.

ALTER TABLE "organization"
  ALTER COLUMN "metadata" TYPE jsonb
  USING CASE
    WHEN "metadata" IS NULL OR "metadata" = '' THEN NULL
    ELSE (CASE WHEN "metadata" ~ '^[\s]*[{\[]' THEN "metadata"::jsonb ELSE NULL END)
  END;

ALTER TABLE "job_roles"
  ALTER COLUMN "permissions" TYPE jsonb
  USING CASE
    WHEN "permissions" IS NULL OR "permissions" = '' THEN NULL
    ELSE (CASE WHEN "permissions" ~ '^[\s]*[{\[]' THEN "permissions"::jsonb ELSE NULL END)
  END;

ALTER TABLE "orders"
  ALTER COLUMN "delivery_info" TYPE jsonb
  USING CASE
    WHEN "delivery_info" IS NULL OR "delivery_info" = '' THEN NULL
    ELSE (CASE WHEN "delivery_info" ~ '^[\s]*[{\[]' THEN "delivery_info"::jsonb ELSE NULL END)
  END;

ALTER TABLE "payment_transactions"
  ALTER COLUMN "request_payload" TYPE jsonb
  USING CASE
    WHEN "request_payload" IS NULL OR "request_payload" = '' THEN NULL
    ELSE (CASE WHEN "request_payload" ~ '^[\s]*[{\[]' THEN "request_payload"::jsonb ELSE NULL END)
  END;

ALTER TABLE "payment_transactions"
  ALTER COLUMN "callback_payload" TYPE jsonb
  USING CASE
    WHEN "callback_payload" IS NULL OR "callback_payload" = '' THEN NULL
    ELSE (CASE WHEN "callback_payload" ~ '^[\s]*[{\[]' THEN "callback_payload"::jsonb ELSE NULL END)
  END;

ALTER TABLE "audit_logs"
  ALTER COLUMN "before_data" TYPE jsonb
  USING CASE
    WHEN "before_data" IS NULL OR "before_data" = '' THEN NULL
    ELSE (CASE WHEN "before_data" ~ '^[\s]*[{\[]' THEN "before_data"::jsonb ELSE NULL END)
  END;

ALTER TABLE "audit_logs"
  ALTER COLUMN "after_data" TYPE jsonb
  USING CASE
    WHEN "after_data" IS NULL OR "after_data" = '' THEN NULL
    ELSE (CASE WHEN "after_data" ~ '^[\s]*[{\[]' THEN "after_data"::jsonb ELSE NULL END)
  END;

-- Outbox pattern for payment callbacks. See lib/payment-events.ts for details.

CREATE TABLE "payment_events" (
  "id" text PRIMARY KEY,
  "organization_id" text NOT NULL REFERENCES "organization"("id") ON DELETE CASCADE,
  "order_id" text NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
  "payment_transaction_id" text REFERENCES "payment_transactions"("id") ON DELETE SET NULL,
  "event_type" text NOT NULL,
  "payload" jsonb,
  "status" text NOT NULL DEFAULT 'pending',
  "attempts" integer NOT NULL DEFAULT 0,
  "last_error" text,
  "processed_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX "payment_events_organization_id_idx" ON "payment_events" ("organization_id");
CREATE INDEX "payment_events_order_id_idx" ON "payment_events" ("order_id");
CREATE INDEX "payment_events_status_idx" ON "payment_events" ("status");
CREATE INDEX "payment_events_created_at_idx" ON "payment_events" ("created_at");

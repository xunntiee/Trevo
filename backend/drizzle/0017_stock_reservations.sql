-- Soft stock reservation cho public/gateway orders đang chờ thanh toán.
-- Tránh kịch bản: pending order giữ stock 15 phút → POS từ chối khách walk-in,
-- sau đó pending timeout → mất sale + stock-tx log bị clutter.

CREATE TABLE "stock_reservations" (
  "id" text PRIMARY KEY,
  "organization_id" text NOT NULL REFERENCES "organization"("id") ON DELETE CASCADE,
  "product_id" text NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
  "order_id" text NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
  "quantity" integer NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "consumed_at" timestamptz,
  "released_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX "stock_reservations_organization_id_idx" ON "stock_reservations" ("organization_id");
CREATE INDEX "stock_reservations_product_id_idx" ON "stock_reservations" ("product_id");
CREATE INDEX "stock_reservations_order_id_idx" ON "stock_reservations" ("order_id");
CREATE INDEX "stock_reservations_active_idx" ON "stock_reservations"
  ("product_id", "consumed_at", "released_at", "expires_at");

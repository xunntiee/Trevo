# Architecture

## System Shape

Trevo is a modular monolith:
- frontend: React SPA
- backend: Express API
- database: PostgreSQL through Drizzle ORM
- auth: Better Auth with organization plugin

This shape is intentional. It keeps the project easy to run, inspect, demo, and defend while still preserving real business boundaries.

## Runtime Topology

```text
Browser
  -> React/Vite frontend
  -> Express backend
  -> PostgreSQL
```

Public and external flows use the same backend with different entry points:
- `/api/v1/*`: authenticated internal API
- `/api/public/*`: public order flow by organization slug
- `/api/external/*`: API key protected integration API
- `/api/auth/*`: Better Auth endpoints

## Frontend Architecture

The frontend uses:
- React 19
- Vite
- TypeScript
- React Router
- TanStack Query
- shadcn/ui and Radix primitives
- Tailwind CSS v4
- Zod for high-value forms
- Recharts for dashboard analytics

Important patterns:
- major pages are lazy-loaded in `frontend/src/App.tsx`
- internal pages use `DashboardLayout`
- shared page states live in `components/page-header.tsx`, `empty-state.tsx`, `state-panel.tsx`, and `status-pill.tsx`
- product management is split under `frontend/src/features/products`
- system API key manager is shared under `frontend/src/features/system`

Dashboard direction:
- the dashboard is now a dense operations surface
- it combines range presets, KPI cards, revenue movement, order cadence, attention queues, stock watchlist, and recent activity
- dashboard data is currently derived from existing list/summary APIs

## Backend Architecture

The backend uses:
- Express routers
- controller/service split per module
- Drizzle schema and SQL migrations
- Zod validation middleware
- centralized error handling
- request ID and request logging middleware
- route-level authorization with `authorize(resource, action)`

Module pattern:

```text
backend/src/modules/<module>/
  <module>.route.ts
  <module>.controller.ts
  <module>.service.ts
  <module>.validation.ts
```

Core modules:
- `category`
- `product`
- `stock`
- `customer`
- `order`
- `cashflow`
- `public-order`
- `api-key`
- `external`
- `workspace`

## Database Model

PostgreSQL stores both Better Auth tables and Trevo domain tables.

Important domain tables:
- `categories`
- `products`
- `stock_transactions`
- `customers`
- `orders`
- `order_items`
- `incomes`
- `expenses`
- `api_keys`
- `audit_logs`

Multi-tenancy:
- business tables are scoped by `organization_id`
- internal API requests must carry organization context
- public/external flows resolve organization from slug or API key

## Business Boundaries

### Product and stock
- product stock is denormalized in `products.currentStock`
- stock history remains immutable in `stock_transactions`
- stock writes must update both stock transaction history and `currentStock` in one transaction

### Orders
- internal orders can be tied to customers or guest recipient data
- status transitions are constrained
- shipping can trigger stock movement
- paid orders can create income records
- owner can view all, member is constrained by own/assigned scope

### Cashflow
- incomes and expenses are separate records
- sync endpoints are idempotent recovery tools
- paid order to income and stock-in to expense are the core automation paths

### Public order
- public buyers use `/:orgSlug/order`
- public orders are organization-scoped without internal auth
- payment flow is demo/mock oriented

### External API
- API keys are hashed
- raw keys are only shown on creation
- external requests use `x-api-key`
- API key can be revoked, expired, IP/origin constrained, and rate-limited
- `lastUsedAt` is updated on successful usage

## Security Model

Internal access:
- `requireOrgContextMiddleware` validates organization/user headers
- `authorize(resource, action)` resolves membership and role
- services keep record-level ownership checks where actual record data is needed

External access:
- API key auth resolves organization context
- rate limiting is per key and in-memory
- optional IP/origin allow-list is supported

Known production gap:
- in-memory rate limiting must move to Redis or another shared store for multi-instance deployment

## Configuration

Backend env:
- `DATABASE_URL`
- `PORT`
- `APP_BASE_URL`
- `CORS_ORIGINS`
- `TRUSTED_ORIGINS`
- `PUBLIC_PAYMENT_SECRET`
- `EXTERNAL_API_RATE_LIMIT`

Frontend env:
- `VITE_API_BASE_URL`

Docker env:
- `DB_PASSWORD`

## Architecture Issues To Improve

1. Dashboard data should eventually use dedicated analytics endpoints instead of deriving everything from list responses.
2. External rate limit state should be shared outside process memory.
3. API response format should remain strictly enforced as modules grow.
4. Public payment should be replaced with a real gateway adapter before production.
5. Product/category/customer/order forms should continue moving toward shared form patterns.
6. Frontend manual chunking should be added to reduce large bundle warnings.

## Architectural Patterns Adopted

Section này mô tả các pattern đã được triển khai sau audit gốc (xem [TREVO_AUDIT.md](../TREVO_AUDIT.md) phần "Implementation Progress").

### 1. Outbox pattern cho payment callbacks

Vấn đề: payment confirm cần update payment + orders + income + loyalty trong 1 transaction. Nếu side effect (income/loyalty) fail → toàn bộ rollback → khách đã trả tiền nhưng order vẫn `pending`.

Giải pháp:
- Bảng `payment_events` (migration 0016) làm outbox
- Confirm transaction CHỈ làm: update payment_transactions + update orders + INSERT `payment_events` row → commit
- Sau commit, enqueue BullMQ job `payment-events` → worker đọc event row → execute income/loyalty với retry độc lập

Lợi ích:
- Payment status không bao giờ lệch với reality
- Side effect failure không kéo theo
- Audit trail rõ ràng từ `payment_events.status` + `attempts` + `last_error`

Code: `backend/src/lib/payment-events.ts`, `backend/src/jobs/worker.ts`.

### 2. Soft stock reservation cho pending orders

Vấn đề: Public order tạo lúc 10:00, khách 15 phút sau mới chuyển khoản/hoàn tất thanh toán. Nếu trừ `currentStock` ngay → khách walk-in 10:05 thấy hết hàng → mất sale. Nếu timeout, restore stock tạo cặp stock-tx out/in ảo trong audit log.

Giải pháp:
- Bảng `stock_reservations` (migration 0017) với `expires_at`, `consumed_at`, `released_at`
- Public order create → INSERT reservation, KHÔNG stock-out
- Available stock query = `currentStock - SUM(active reservations)`
- Payment paid → mark consumed_at + tạo stock-out thật
- Timeout/cancel → mark released_at (không cần stock-in ngược)

Lợi ích:
- `currentStock` luôn = số vật lý trong kho, sạch
- POS thấy "available" thay vì "currentStock minus reservation"
- Stock-tx log không có cặp out/in ảo

Code: `backend/src/lib/stock-reservation.ts`, `backend/src/modules/public-order/public-order.service.ts`.

### 3. Daily aggregate table cho dashboard

Vấn đề: Dashboard load = 26 SQL aggregate query (10 cho period current + 10 cho previous + chart timeline). Tốn 200-500ms ở scale 100k orders.

Giải pháp:
- Bảng `order_daily_metrics(org, date, revenue, paid_revenue, order_count, units_sold, ...)` (migration 0014)
- Refresh service `refreshOrderDailyMetricsTx` re-aggregate 1 ngày từ raw orders/order_items/products/customers/incomes/expenses bằng 1 CTE query
- Dashboard `computePeriodMetrics` fast-path đọc từ aggregate khi `access.orderScope === "all"`
- Order mutations enqueue async refresh qua BullMQ (jobId dedup `refresh:<org>:<date>` → 50 đơn cùng ngày = 1 refresh)

Lợi ích:
- Dashboard load: 26 query → 3-6 query
- Refresh out of request thread (không thuế POS response time)
- Owner-level fast path; member-level fallback raw queries

Code: `backend/src/lib/order-daily-metrics.ts`, `backend/src/modules/dashboard/dashboard.service.ts`.

### 4. Atomic conditional UPDATE chống race condition

Pattern dùng cho counters phải >= 0 hoặc <= limit:

```sql
UPDATE table
SET counter = counter + delta
WHERE counter + delta >= 0
  AND (limit IS NULL OR counter + delta <= limit)
RETURNING id;
```

Nếu affected rows = 0 → throw 409.

Áp dụng:
- **Promotion `usedCount`** vs `usageLimit` — chống 2 đơn cùng dùng code có lượt cuối
- **Customer `loyaltyPoints`** vs redeem amount — chống 2 redeem race
- **Stock `currentStock`** vs decrement quantity — đã có sẵn

Code: `backend/src/modules/order/order.service.ts` (promotion), `backend/src/modules/customer/customer-loyalty.ts` (loyalty), `backend/src/modules/stock/stock.shared.ts` (stock).

### 5. Timezone-aware aggregation

Vấn đề: Postgres server thường UTC, user VN UTC+7. `DATE(created_at)` mặc định dùng session TZ → đơn lúc 6:59 sáng VN bị tính sang ngày trước (vì UTC).

Giải pháp:
- Env var `BUSINESS_TIMEZONE` (default `Asia/Ho_Chi_Minh`)
- Helper `businessDate(col)` = `date(col AT TIME ZONE env.BUSINESS_TIMEZONE)`
- Áp dụng ở mọi day-bucket: dashboard chart, order_daily_metrics CTE, customer/expense day filter

Code: `backend/src/lib/sql-helpers.ts`.

### 6. Money columns: bigint thay vì doublePrecision

Audit chỉ ra: `doublePrecision` cho money là silent data-integrity bug (0.1+0.2=0.30000000000000004). Migration 0013 convert toàn bộ money columns sang `bigint` (whole VND, không có fractional unit). Validators thêm `.int()` ở Zod.

Helper `money(name)` trong `schema.ts`:
```ts
const money = (name: string) => bigint(name, { mode: "number" });
```

Mode `"number"` an toàn cho VND vì max realistic ~10^11 < `Number.MAX_SAFE_INTEGER` (9×10^15).

### 7. Defense-in-depth org isolation

Trước: `requireOrgContextMiddleware` chỉ đọc `x-organization-id` header và trust. User logged-in có thể inject header org khác và đọc data.

Sau: middleware query `member` table để verify session user thực sự là member của org đó. Throw 403 nếu không. Backed up bởi service-level `resolveAccess` (defense-in-depth).

Code: `backend/src/middlewares/require-org-context.middleware.ts`.

### 8. Last-owner guard via better-auth hooks

Better-auth `organization` plugin có `organizationHooks`:
- `beforeRemoveMember` — chặn xoá owner cuối
- `beforeUpdateMemberRole` — chặn demote owner cuối thành member

Không có guard này, user có thể tạo zombie org (không ai login được).

Code: `backend/src/lib/auth.ts`.

### 9. Vietnamese unaccent search

Postgres `unaccent` extension (migration 0018) cho phép strip diacritics ở cả column và query. Helper `unaccentIlike(col, pattern)` = `unaccent(col) ILIKE unaccent(pattern)`.

Áp dụng customer/product/order/supplier/purchase-order search → gõ "nguyen van" tìm được "Nguyễn Văn".

### 10. BullMQ queues

5 queues hoạt động:
- `email` — gửi email reset password / verification
- `public-order` — cleanup public order quá hạn (repeatable mỗi 60s)
- `cashflow` — sync orders → incomes, stock-in → expenses (on-demand)
- `metrics` — refresh order_daily_metrics async với jobId dedup
- `payment-events` — process outbox payment events với retry

Worker `startBackgroundWorkers()` khởi động cùng `app.listen()`. Repeatable jobs với cùng `jobId` chỉ schedule 1 lần dù multiple instance backend → distributed lock built-in.

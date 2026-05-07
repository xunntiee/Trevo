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

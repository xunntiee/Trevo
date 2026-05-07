# Technical Review and Improvement Notes

This document records the current engineering assessment of Trevo. It is meant to be direct: what is sound, what is not enough yet, what should be fixed, and what can wait.

## Executive Summary

Trevo is no longer a rough thesis scaffold. The current system is credible for a serious demo because it has complete end-to-end flows:
- owner/member authentication and workspace access
- catalog and stock management
- customer and order management
- internal POS order creation
- stock and cashflow side effects
- public ordering
- external API by API key
- deterministic demo setup

The project is still not production-ready. The main remaining work is hardening, not adding new modules.

## Strong Parts

### Product and stock
- `products.currentStock` avoids expensive stock aggregation in product tables.
- `stock_transactions` keeps an immutable movement log.
- manual stock changes run in transactions and create audit logs.
- product list can show stock without an extra fragile stock-quantity query.

### Orders
- order list supports search, status filters, payment filters, shipping filters, assignee filters, and customer filters.
- order detail gives a proper demo surface instead of only list rows.
- order completion is constrained by payment and shipping state.
- order shipping can trigger stock movement.
- paid orders can create income records idempotently.

### Access control
- internal routes use organization/user context.
- `authorize(resource, action)` centralizes route-level permission checks.
- services still enforce own-scope checks where record data is required.

### Demo readiness
- seed/reset scripts create deterministic data.
- Docker Compose can run the database, backend, and frontend.
- docs now explain local and Docker setup.

## Issues and Risks

### 1. Dashboard is frontend-derived
The dashboard computes several analytics from list endpoints. This is acceptable for demo data, but weak for larger datasets.

Impact:
- unnecessary payload size
- list endpoint limits can distort analytics
- dashboard performance will degrade as orders grow

Recommended fix:
- add backend dashboard endpoints for revenue trend, top products, top customers, stock risk, and order cadence.
- keep the current frontend layout, but move aggregation server-side.

Priority: high after demo polish

### 2. Rate limiting is in-memory
External API rate limiting uses a process-local map.

Impact:
- multiple backend instances will not share counters
- restart clears all counters
- not suitable for production abuse control

Recommended fix:
- replace with Redis-backed counters or a managed rate-limit layer.

Priority: high before production

### 3. Payment is demo/mock oriented
Public payment status is enough for a demo, but not a real gateway model.

Impact:
- no durable payment transaction table
- no gateway event history
- limited reconciliation story

Recommended fix:
- add `payment_transactions`
- store provider, external transaction ID, amount, status, raw callback summary, and timestamps.
- make callbacks idempotent by provider transaction ID.

Priority: medium

### 4. Workspace member management is incomplete
The app can show members, but owner-level member CRUD is not complete.

Impact:
- demo can show role separation, but not full workspace administration.

Recommended fix:
- add invite member flow
- add role update where Better Auth organization plugin supports it
- add revoke/remove member flow with guardrails.

Priority: medium

### 5. Frontend bundle still warns
Vite build passes, but there are large chunk warnings.

Impact:
- slower initial load
- poorer production delivery story

Recommended fix:
- add `manualChunks` for React/vendor, charting, auth, and UI primitives.
- consider loading Recharts only on dashboard route.

Priority: medium

### 6. Soft delete is uneven
Products and customers have `deletedAt`. Other domain entities rely on status or hard presence.

Impact:
- data retention rules are not uniform.
- audit/history rules need clearer policy.

Recommended fix:
- document entity lifecycle per table.
- keep orders immutable/status-driven.
- keep stock transactions immutable.
- use soft delete only for mutable master data.

Priority: low-medium

### 7. API envelope consistency must stay enforced
Many modules now use a consistent success/error shape, but this can regress as endpoints grow.

Recommended fix:
- add tests for representative error responses.
- avoid raw `res.json(...)` in new internal controllers except health/simple metadata endpoints.

Priority: medium

### 8. Missing frontend automated tests
Backend integration tests exist. Frontend behavior is currently protected mostly by TypeScript build.

Impact:
- UI regressions can slip in.

Recommended fix:
- add Playwright smoke tests for login, dashboard, products, POS order, order detail, and public order.

Priority: medium

## Logic Adequacy

### Good enough for demo
- stock-in/out and `currentStock`
- order status/payment/shipping transition checks
- paid order to income sync
- public order creation and status tracking
- external API product listing and order creation
- owner/member scope separation

### Not enough for production
- payment reconciliation
- distributed rate limiting
- order stock reservation before shipping
- background job retry model
- warehouse/location support
- role customization beyond owner/member

## Recommended Fix Order

1. Add dashboard backend aggregation endpoints.
2. Add frontend manual chunks and bundle budget.
3. Add Playwright smoke tests for demo-critical flows.
4. Add payment transaction table and callback idempotency.
5. Add owner member management CRUD/invite flow.
6. Move external rate limiting to Redis.
7. Add CI for backend build, frontend build, and backend tests.

## What Not To Add Yet

Do not prioritize these until the current gaps are handled:
- RFQ
- contracts
- attendance
- document management
- manufacturing/BOM
- full accounting suite
- microservice decomposition

These modules would expand scope without fixing the remaining reliability gaps.

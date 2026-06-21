# Roadmap

Trevo has reached the serious-demo baseline. The next roadmap should focus on reliability, clarity, and delivery quality.

## Completed

### Core modules
- auth and organization context
- owner/member RBAC
- categories and products
- stock transactions and denormalized `currentStock`
- customers and assignments
- internal orders and POS order creation
- cashflow summary, incomes, expenses, and sync
- dashboard
- public order flow
- API key and external API

### Hardening
- route-level authorization
- Zod validation on core backend routes
- audit logs for selected critical mutations
- API key revoke/expiry/last-used behavior
- external API rate-limit headers
- deterministic demo seed/reset
- Docker Compose demo path

### Frontend polish
- product feature decomposition
- order detail page
- invoice print page
- system administration pages
- dashboard rebuilt as an operations surface
- shared page/header/state patterns

## Phase 1: Stabilize Current Demo

Goal: make the existing serious demo dependable.

Tasks:
1. Add Playwright smoke tests for login, dashboard, products, stock, POS order, order detail, public order.
2. Add Docker smoke test notes or script.
3. Add frontend manual chunks to reduce bundle warnings.
4. Add a short demo checklist for common failure recovery.
5. Validate that seed/reset works on a clean database and after repeated runs.

Exit criteria:
- frontend build passes
- backend build passes
- backend integration tests pass
- demo seed/reset passes from clean DB
- browser smoke path is documented or automated

## Phase 2: Backend Analytics and Reporting

Goal: stop making the dashboard depend on heavy list endpoints.

Tasks:
1. Add `/api/v1/dashboard/summary`.
2. Add `/api/v1/dashboard/revenue-trend`.
3. Add `/api/v1/dashboard/top-products`.
4. Add `/api/v1/dashboard/top-customers`.
5. Add `/api/v1/dashboard/stock-risk`.
6. Refactor frontend dashboard queries to use these endpoints.

Exit criteria:
- dashboard data is server-aggregated
- dashboard works with paginated order lists
- dashboard payload is smaller and predictable

## Phase 3: Workspace Administration

Goal: make owner/admin surfaces feel complete.

Tasks:
1. Add invite member flow.
2. Add role display and role update where supported.
3. Add remove/revoke member flow with owner guardrails.
4. Add member assignment visibility for customers/orders.

Exit criteria:
- owner can demonstrate basic workspace administration
- member access behavior remains constrained

## Phase 4: Payment and Public Order Hardening

Goal: make public order/payment logic closer to real operation.

Tasks:
1. Add `payment_transactions`.
2. Store gateway/provider transaction ID.
3. Make payment callbacks idempotent.
4. Add public order payment timeline.
5. Add clearer payment failure/refund states if needed.

Exit criteria:
- payment history is auditable
- repeated callbacks do not duplicate side effects

## Phase 5: Production Readiness

Goal: make Trevo deployable beyond a local demo.

Tasks:
1. Replace in-memory external rate limiting with Redis or managed rate limiting.
2. Add CI for backend build, frontend build, and backend tests.
3. Add health/readiness endpoints beyond `/ping` if needed.
4. Add database backup/restore workflow.
5. Add logging/monitoring notes for deployment.

Exit criteria:
- app has a repeatable deployment story
- production risks are documented and controlled

## Deferred

Keep these out of the next cycle:
- RFQ
- contracts
- attendance
- document management
- manufacturing/BOM
- full accounting suite
- microservices

Reason: they expand scope before the current product is hardened.

## Mini ERP Identity Layer

Once the current demo is stable, Trevo should prioritize the next ERP-shaped
business layer described in
[`mini-erp-next-6-priorities.md`](./mini-erp-next-6-priorities.md):

1. lightweight quotation to sales order flow
2. clearer purchase order to goods receiving flow
3. minimal invoice / receivable / payable layer
4. inventory by location, branch, or warehouse
5. stronger linkage between sales, purchasing, stock, and cashflow
6. reporting that combines operations and finance-lite visibility

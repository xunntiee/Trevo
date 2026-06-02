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
- order creation now deducts stock immediately, and cancel/return flows can restore stock.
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

### 1. Public unpaid orders still need stronger expiry orchestration
Public orders now deduct stock at creation time and also have a scheduled timeout cleanup. That removes abandoned holds automatically, but the cleanup is still an in-process scheduler.

Impact:
- each backend instance would run its own cleanup loop
- multi-instance deployments still need leader election or an external scheduler
- expiry policy is time-based and not yet tied to a real gateway/session lifecycle

Recommended fix:
- move timeout cleanup to a distributed job runner or a single scheduled worker
- store expiry/session state more explicitly if a real gateway is introduced
- add operational visibility for cleanup runs and failures

Priority: medium-high before production

### 2. Rate limiting is in-memory
External API rate limiting uses a process-local map.

Impact:
- multiple backend instances will not share counters
- restart clears all counters
- not suitable for production abuse control

Recommended fix:
- replace with Redis-backed counters or a managed rate-limit layer.

Priority: high before production

### 3. Payment is still demo/mock oriented
Public payment now records durable transaction rows and handles duplicate callbacks safely, but it is still not a real gateway model.

Impact:
- no real gateway capture/settlement flow
- no provider signature verification or webhook authenticity checks
- reconciliation is still limited to the internal mock payment flow

Recommended fix:
- integrate a real payment provider
- verify provider callbacks/webhook signatures
- add reconciliation and retry workflows beyond the mock callback path

Priority: medium

### 4. Workspace invitation delivery is still basic
The app now supports owner-side invite/cancel/remove flows and onboarding accept/reject, but the invitation experience still depends on in-app surfaces.

Impact:
- no configured invitation email delivery yet
- invitation acceptance is available in onboarding, but not broadly surfaced across the product
- workspace administration works for demo, but notification/discovery is still thin

Recommended fix:
- configure Better Auth `sendInvitationEmail`
- surface pending invitations in account/dashboard areas, not only onboarding
- add lightweight audit/notification handling around membership changes

Priority: medium

### 5. Soft delete is uneven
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

### 6. API envelope consistency must stay enforced
Many modules now use a consistent success/error shape, but this can regress as endpoints grow.

Recommended fix:
- add tests for representative error responses.
- avoid raw `res.json(...)` in new internal controllers except health/simple metadata endpoints.

Priority: medium

### 7. Missing frontend automated tests
Backend integration tests exist. Frontend behavior is currently protected mostly by TypeScript build.

Impact:
- UI regressions can slip in.

Recommended fix:
- add Playwright smoke tests for login, dashboard, products, POS order, order detail, and public order.

Priority: medium

## Logic Adequacy

### Good enough for demo
- stock-in/out and `currentStock`
- order creation stock deduction with rollback on cancel/return paths
- order status/payment/shipping transition checks
- paid order to income sync
- public order creation and status tracking
- external API product listing and order creation
- owner/member scope separation

### Not enough for production
- payment reconciliation
- distributed rate limiting
- distributed timeout cleanup coordination
- background job retry model
- role customization beyond owner/member

## Recommended Fix Order

1. Add payment transaction table and callback idempotency.
2. Move public order timeout cleanup to a distributed scheduler.
3. Add invitation delivery and broader acceptance UX.
4. Add Playwright smoke tests for demo-critical flows.
5. Move external rate limiting to Redis.
6. Add observability plus backup/restore runbooks for deployment.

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

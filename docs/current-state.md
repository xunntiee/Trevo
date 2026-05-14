# Current State

Trevo is a serious-demo mini ERP for retail operations. It is inspired by Ritel, but intentionally keeps a smaller scope: catalog, stock, customers, orders, cashflow, dashboard, public ordering, and external API access.

## What Works Now

### Identity and workspace
- Better Auth email/password authentication
- organization context through Better Auth organization plugin
- owner/member role model
- internal API context through `x-organization-id` and `x-user-id`
- route-level authorization middleware

### Business modules
- category and product management
- denormalized product stock through `products.currentStock`
- immutable stock transaction history
- customer management with own/all access scope
- internal order list, filters, detail page, status update, and POS creation
- order stock side effects on shipping/return paths
- paid order to income sync
- cashflow summary, incomes, expenses, and recovery sync endpoints
- public order page by organization slug
- API key management and external product/order API

### Frontend surfaces
- dashboard rebuilt as an operations control surface
- product management split into feature components and hook logic
- stock, customers, customer detail, orders, order detail, POS, cashflow
- print-friendly invoice page
- public order flow
- system area for documents, organization, settings, and account, with several demo-first metadata panels
- shared UI primitives for page headers, empty states, state panels, status pills, and textareas

### Demo operations
- deterministic seed/reset scripts
- demo accounts and stable fixture data
- Docker Compose stack with PostgreSQL, backend, and frontend
- `.env.example` files for root, backend, and frontend

## Current Demo Flows

1. Owner catalog and stock
- login as owner
- review dashboard, products, categories, and stock
- inspect stock history

2. Staff internal order
- login as member
- create order from POS
- open order detail
- update payment/shipping/order status
- print invoice

3. Public order
- open `/:orgSlug/order`
- create a guest order
- initialize or simulate payment
- track public order status

4. External API
- use `x-api-key`
- list products
- create external orders
- inspect API key last-used/revoke behavior

## Known Gaps

These gaps do not block a serious demo, but they matter before calling Trevo production-ready:
- external API rate limiting is in-memory and not shared across instances
- no monitoring, tracing, or alerting
- no automated database backup/restore workflow
- workspace membership lifecycle is still partial: no invite/remove flow through UI yet
- invoice is browser-print HTML, not a PDF/export pipeline
- internal and public orders do not reserve or deduct stock at order-creation time; stock only moves when shipping starts
- shipping-time stock deduction is still exposed to race-condition / oversell risk because availability is checked before movement without a reservation or locking strategy
- public payment is demo/mock oriented, not a real payment gateway integration with a durable transaction ledger

## Current Readiness

- thesis/demo readiness: strong
- internal stakeholder demo readiness: credible
- production readiness: partial

Trevo should now be improved by hardening existing flows, not by adding unrelated ERP modules.

# Trevo Current State and Recommendations

## 1. Project position

Trevo is now past the "foundation only" stage. It already has a usable thesis-grade MVP across backend, frontend, and core business flows:

- auth + organization context
- RBAC owner/member + own/all
- category/product management
- immutable stock transactions
- customer management
- internal order lifecycle
- cashflow sync
- dashboard KPI
- public order flow
- API key + external API minimum

## 2. What is implemented now

### Backend

- internal APIs under `/api/v1`
- public APIs under `/api/public`
- external APIs under `/api/external`
- strict org context via `x-organization-id`
- user context via `x-user-id`
- API key auth + rate-limit for external integration

### Business flows

- stock is derived from `stock_transactions`
- shipping creates stock-out transactions
- return/cancel from shipping creates stock-in transactions
- paid orders create income records idempotently
- stock-in sync creates expense records idempotently

### Frontend

- dashboard layout + sidebar navigation
- product/category/stock pages
- customer list + customer detail
- order list with search/filter/paging
- POS-style internal order creation page
- cashflow page
- API key page
- public order page

## 3. Logic tightened in this revision

- internal order creation now supports:
  - real assignee selection from workspace members
  - delivery/recipient info stored in `deliveryInfo`
  - expected delivery time stored consistently
- guest/internal manual orders must identify a recipient
- new orders can no longer start with invalid shipping states
- order completion is blocked unless:
  - shipping is completed
  - payment is marked paid
- workspace member list is now available through API
- order list no longer fetches items/customers with naive N+1 logic
- dashboard customer labels now prefer real names over fallback ids
- public payment callback now also advances order status more coherently

## 4. Remaining gaps

These are not blockers for the MVP, but they are the most reasonable next improvements:

1. Workspace/member management UI for owner
2. Order detail page instead of status-only dialog
3. Invoice printing/export
4. Better dashboard metrics:
   - gross margin
   - conversion by payment status
   - fulfillment rate
5. External API expansion:
   - order detail/status
   - customer create/read
6. Demo seed script and fixed demo dataset

## 5. Recommended next additions

### Priority A

- seed script for defense/demo
- order detail page
- better docs + ERD + sequence diagrams

### Priority B

- member management UI
- invoice print action
- more external API endpoints

### Priority C

- reorder point automation
- POS shift open/close
- route-level code splitting for frontend bundle size

## 6. Engineering note

Current build/test status:

- backend build: pass
- frontend build: pass
- backend integration test: pass

This means Trevo is now in a valid state for continued thesis hardening rather than rescue work.

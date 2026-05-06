# Trevo Roadmap

## 1. Current status

| Phase | Scope | Status |
|---|---|---|
| 0 | Scope + architecture freeze | Done |
| 1 | Backend foundation + migration flow | Done |
| 2 | Auth + org context + RBAC | Done |
| 3 | Product + inventory core | Done |
| 4 | CRM + internal order flow | Done |
| 5 | Cashflow automation | Done |
| 6 | Dashboard MVP | Done |
| 7 | Public order + payment mock flow | Done |
| 8 | API key + external API minimum | Done |
| 9 | Thesis hardening + defense package | In progress |

## 2. What is finished in code

### Core flows

- internal order lifecycle
- stock deduction and return logic
- customer own/all scope
- POS-style internal order creation
- public customer ordering
- API-key external ordering

### Support flows

- dashboard KPI
- cashflow sync
- workspace member listing
- customer detail with recent orders
- order search/filter/paging
- refactored product module with optimistic UX
- denormalized `products.currentStock`
- API success/error envelope across internal business modules
- route-level authorization middleware
- Zod request validation on core modules
- audit logging on critical mutations
- external API rate-limit headers + API key last-used tracking

### Quality gates

- backend build: pass
- frontend build: pass
- backend integration test: pass

## 3. Immediate next sprint

### Sprint A - thesis hardening

1. add seed/demo dataset
2. write defense demo scripts
3. finalize ERD + sequence diagrams
4. freeze docs to match code exactly
5. apply route-level code splitting if bundle size becomes a demo concern
6. document RBAC, audit log, and external API lifecycle in thesis report

### Sprint B - product polish

1. order detail page
2. invoice print/export
3. better error states for public/payment flows
4. more integration tests for public/external APIs
5. frontend Zod validation for customer/order/API key forms

### Sprint C - reasonable feature additions

Choose only one or two:

1. reorder point automation
2. POS shift open/close
3. external API expansion for order status/customer sync

## 4. Recommended cut line

If schedule tightens, keep:

- category/product
- stock
- customer
- internal orders
- cashflow
- dashboard
- public order

Defer first:

- invoice printing
- expanded external API
- optional differentiator features

## 5. Risks and mitigation

### Risk

business logic drifts away from docs

### Mitigation

update docs only after code changes settle and verify with build/test

### Risk

demo data unstable or inconsistent

### Mitigation

use one-click seed/reset dataset

### Risk

public payment integration unreliable in defense environment

### Mitigation

keep mock callback flow for controlled demo

## 6. Suggested additions after MVP

1. member management UI for owner
2. invoice/receipt export
3. route-level frontend code splitting
4. more advanced analytics:
   - fulfillment rate
   - margin trend
   - customer repeat ratio

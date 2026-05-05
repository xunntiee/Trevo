# Trevo MVP Scope

## 1. In scope

| Module | Notes | Status |
|---|---|---|
| Auth + Organization context | Better Auth + active org context | Done |
| RBAC | owner/member + own/all | Done |
| Category | CRUD | Done |
| Product | CRUD | Done |
| Stock | immutable transactions + quantity query | Done |
| Customer | CRUD + own/all + detail | Done |
| Internal Orders | list/filter/POS create/status lifecycle | Done |
| Cashflow | summary + incomes/expenses + sync | Done |
| Dashboard | KPI + trend + top lists | Done |
| Public Order | public product list + create + status + mock payment | Done |
| API Key + External API | create/list/revoke + products/orders | Done |

## 2. Explicitly out of scope

- RFQ
- contract management
- attendance
- document management
- full OAuth/SSO provider
- advanced manufacturing/BOM logic

## 3. MVP logic guarantees

1. stock must always come from transaction history
2. paid order must not create duplicate income records
3. guest/internal manual order must still identify recipient info
4. completed order must not bypass shipping/payment rules

## 4. Cut line if schedule shrinks

Keep first:

- product/category
- stock
- customer
- internal order
- cashflow
- dashboard
- public order

Defer first:

- invoice printing
- expanded external API
- optional differentiator feature

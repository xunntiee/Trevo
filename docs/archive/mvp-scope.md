# Scope

Trevo started as a thesis MVP, but it now targets serious-demo quality. This file defines what belongs in the current product boundary.

## In Scope

| Area | Current status | Notes |
|---|---:|---|
| Auth and organization | done | Better Auth with active organization |
| RBAC | done | owner/member with own/all scope |
| Categories | done | CRUD and sidebar navigation |
| Products | done | CRUD, active flag, SKU, prices, category |
| Stock | done | immutable transactions and `currentStock` |
| Customers | done | list, filters, detail, assignments |
| Internal orders | done | list, filters, POS create, detail, status updates |
| Cashflow | done | summary, income/expense records, sync helpers |
| Dashboard | done | operations shell, KPIs, charts, activity, attention queue |
| Public order | done | public catalog, create order, status/payment tracking |
| API keys | done | create, list, revoke, last used |
| External API | done | products and order creation |
| Demo operations | done | seed/reset, Docker Compose, docs |

## Explicitly Out Of Scope

- RFQ
- contract management
- attendance
- document management
- manufacturing/BOM
- full accounting suite
- full OAuth/SSO provider
- microservice architecture

## Current Logic Guarantees

1. Stock changes are recorded as transactions.
2. `products.currentStock` is the fast-read stock counter.
3. Stock transaction and `currentStock` update must stay atomic.
4. Paid order to income sync is idempotent.
5. Stock-in to expense sync is idempotent.
6. Completed order must respect payment and shipping rules.
7. Public and internal guest orders must store recipient data.
8. API keys are hashed and raw keys are not stored.

## Scope Discipline

The next work should improve current modules before adding new ones.

Add only if it strengthens the current product:
- dashboard backend aggregation
- payment transaction log
- member invite/role management
- frontend smoke tests
- Redis-backed external rate limiting

Avoid until later:
- broad ERP modules
- deep analytics warehouse
- production accounting complexity

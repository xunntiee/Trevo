# Trevo Architecture

## 1. Architectural goal

Trevo is a simplified mini-ERP based on the logic of Ritel, but limited to the thesis scope:

- business operations
- product/inventory
- customers/orders
- cashflow
- lightweight external integration

The architecture favors:

- clear business modules
- reproducible multi-tenant behavior
- explicit side-effects for stock and cashflow
- stable demo behavior for thesis defense

## 2. System layers

```text
Frontend (React + Vite + TanStack Query)
  -> REST JSON API
Backend (Express + Better Auth + Domain Services)
  -> Drizzle ORM
PostgreSQL
```

## 3. Backend route groups

- `/api/auth/*`
  - Better Auth handler
- `/api/v1/*`
  - internal authenticated business APIs
- `/api/public/*`
  - public customer ordering flow
- `/api/external/*`
  - third-party integration via API key

## 4. Active backend modules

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

## 5. Core data model

Main thesis tables:

- `categories`
- `products`
- `stock_transactions`
- `customers`
- `orders`
- `order_items`
- `incomes`
- `expenses`
- `api_keys`
- Better Auth org tables: `organization`, `member`, `invitation`, `user`, `session`, `account`

## 6. Key business rules

### Inventory

- `stock_transactions` remains the immutable stock movement ledger
- `products.currentStock` is the denormalized current counter for fast reads
- every stock change must update both:
  - `stock_transactions`
  - `products.currentStock`
  inside the same database transaction
- list/dashboard/product pages should prefer `products.currentStock` for fast reads

### Orders

- internal orders are created in `pending`
- shipping cannot start with invalid initial state
- shipping transition creates stock-out
- return/cancel after shipping creates stock-in
- order payment-income side-effects are now placed inside explicit transaction boundaries where they belong
- order completion is only valid when:
  - shipping is completed
  - payment is paid

### Customer and delivery identity

- internal orders may link to a real customer record
- guest/internal manual orders must still identify a recipient
- recipient/delivery info is stored in `orders.deliveryInfo`
- public orders also use `deliveryInfo` for contact details

### Cashflow

- paid order -> income
- stock-in sync -> expense
- sync endpoints are idempotent recovery tools, not only one-shot hooks

## 7. Security model

### Internal API

- `x-organization-id`
- `x-user-id`
- route access gate via `authorize(resource, action)`
- request parsing/validation via `validateRequest(...)` + Zod schemas
- internal business endpoints use a success envelope:
  - `success`
  - `data`
  - optional `meta`
- internal/public/external errors use:
  - `success: false`
  - `error.code`
  - `error.message`
  - optional `error.details`
  - optional `error.requestId`

### Roles

- `owner`
- `member`

### Access scope

- `all`
- `own`

### External API

- API key hash storage
- revoke support
- expiry support
- optional IP/origin allow-list
- per-key rate limiting
- `lastUsedAt` touch on successful authentication path
- tenant isolation comes from API key -> `organizationId`

## 8. Authorization and validation flow

```text
Route
  -> require org context
  -> authorize(resource, action)
  -> validateRequest(zod schemas)
  -> controller
  -> service/domain logic
  -> db transaction(s) when side-effects are coupled
```

Notes:

- middleware blocks unauthorized access early
- service layer still keeps record-level ownership checks for `own` scope
- service layer also keeps business validation that depends on database state:
  - SKU uniqueness per organization
  - category belongs to organization
  - assignee/customer references belong to organization
  - order state transition correctness

## 9. Audit logging coverage

Audit logs are intentionally lightweight, not event sourcing.

Current tracked actions:

- `product.price_changed`
- `product.activation_changed`
- `stock.manual_adjustment`
- `order.status_changed`
- `api_key.revoked`

## 10. Frontend architecture

Protected internal pages:

- dashboard
- categories
- products
- stocks
- customers
- customer detail
- orders
- internal POS order create
- cashflow
- API keys

The product page is now feature-sliced under:

- `frontend/src/features/products/components/*`
- `frontend/src/features/products/hooks/useProductLogic.ts`
- `frontend/src/features/products/schema.ts`
- `frontend/src/features/products/utils.ts`

Public pages:

- `/:orgSlug/order`
- `/:orgSlug/order/:orderId`

## 11. Current architectural strengths

- module boundaries are now clear enough for thesis documentation
- business side-effects are explicit and testable
- internal/public/external API surfaces are separated cleanly
- the system already supports end-to-end demo scenarios
- route-level authorization is explicit and reviewable
- validation is centralized instead of ad-hoc controller parsing

## 12. Current architectural limitations

- no dedicated workspace/member management UI yet
- no advanced reporting warehouse/materialized analytics layer
- no invoice/print/export subsystem
- frontend bundle is still large and should later be route-split

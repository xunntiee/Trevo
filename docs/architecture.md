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

- product stock is not stored directly on `products`
- stock is computed from `stock_transactions`
- all stock changes are append-only transactions

### Orders

- internal orders are created in `pending`
- shipping cannot start with invalid initial state
- shipping transition creates stock-out
- return/cancel after shipping creates stock-in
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

## 8. Frontend architecture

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

Public pages:

- `/:orgSlug/order`
- `/:orgSlug/order/:orderId`

## 9. Current architectural strengths

- module boundaries are now clear enough for thesis documentation
- business side-effects are explicit and testable
- internal/public/external API surfaces are separated cleanly
- the system already supports end-to-end demo scenarios

## 10. Current architectural limitations

- no dedicated workspace/member management UI yet
- no advanced reporting warehouse/materialized analytics layer
- no invoice/print/export subsystem
- frontend bundle is still large and should later be route-split

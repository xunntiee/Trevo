# Codebase Guide

## Repository layout

```text
Trevo/
  backend/
    drizzle/
    src/
      config/
      controllers/
      db/
      lib/
      middlewares/
      modules/
      routes/
      scripts/
      tests/
  frontend/
    src/
      components/
      features/
      hooks/
      layouts/
      lib/
      pages/
  docs/
```

## Backend highlights

### Configuration
- `backend/src/config/env.ts`
  - central environment parsing and defaults

### Database
- `backend/src/db/schema.ts`
  - Better Auth tables
  - domain tables for categories, products, stock, customers, orders, cashflow, audit logs, and API keys
- `backend/drizzle/*.sql`
  - SQL migrations

### Business modules
- `backend/src/modules/product/`
- `backend/src/modules/category/`
- `backend/src/modules/stock/`
- `backend/src/modules/customer/`
- `backend/src/modules/order/`
- `backend/src/modules/cashflow/`
- `backend/src/modules/public-order/`
- `backend/src/modules/external/`
- `backend/src/modules/api-key/`
- `backend/src/modules/workspace/`

### Demo scripts
- `backend/src/scripts/seed-demo.ts`
- `backend/src/scripts/reset-demo.ts`
- `backend/src/scripts/demo-fixtures.ts`

## Frontend highlights

### Shared app shell
- `frontend/src/layouts/DashboardLayout.tsx`
- `frontend/src/components/app-sidebar.tsx`
- `frontend/src/components/page-header.tsx`
- `frontend/src/components/empty-state.tsx`
- `frontend/src/components/state-panel.tsx`
- `frontend/src/components/status-pill.tsx`

### Feature modules
- `frontend/src/features/products/`
  - decomposed product management UI and logic
- `frontend/src/features/system/`
  - reusable API key manager used by the system settings surface

### Key pages
- `frontend/src/pages/Products.tsx`
- `frontend/src/pages/Stock.tsx`
- `frontend/src/pages/Customers.tsx`
- `frontend/src/pages/CustomerDetail.tsx`
- `frontend/src/pages/Orders.tsx`
- `frontend/src/pages/OrderCreatePos.tsx`
- `frontend/src/pages/OrderDetail.tsx`
- `frontend/src/pages/OrderInvoice.tsx`
- `frontend/src/pages/ApiKeys.tsx`
- `frontend/src/pages/PublicOrder.tsx`
- `frontend/src/pages/WorkspaceMembers.tsx`
- `frontend/src/pages/SystemDocuments.tsx`
- `frontend/src/pages/SystemOrganization.tsx`
- `frontend/src/pages/SystemSettings.tsx`
- `frontend/src/pages/SystemAccount.tsx`

### Frontend shared helpers
- `frontend/src/lib/api-client.ts`
- `frontend/src/lib/auth-client.ts`
- `frontend/src/lib/form-schemas.ts`
- `frontend/src/lib/order-ui.ts`

## Routing summary

### Internal authenticated routes
- `/`
- `/products`
- `/stocks`
- `/customers`
- `/customers/:customerId`
- `/orders`
- `/orders/new`
- `/orders/:orderId`
- `/orders/:orderId/print`
- `/cashflow`
- `/system/api-keys`
- `/settings/documents`
- `/settings/organization`
- `/settings/configuration`
- `/settings/account`

### Public routes
- `/:orgSlug/order`
- `/:orgSlug/order/:orderId`

## Test strategy

- `backend/src/tests/integration.test.ts`
  - API-level integration coverage for stock, orders, cashflow, audit logs, and external API behavior

## Important conventions

- multi-tenancy is enforced by `organizationId`
- route-level access uses `authorize(resource, action)`
- request validation uses Zod
- successful internal APIs follow the `success/data/meta` envelope
- serious-demo fixture data is deterministic and documented

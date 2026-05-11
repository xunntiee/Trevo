# Codebase Guide

## Repository Layout

```text
Trevo/
  backend/
    drizzle/                 SQL migrations and Drizzle metadata
    src/
      config/                environment parsing
      controllers/           auth bridge controller
      db/                    Drizzle database and schema
      lib/                   shared backend helpers
      middlewares/           Express middleware
      modules/               business modules
      routes/                API router composition
      scripts/               seed/reset demo scripts
      tests/                 integration tests
  frontend/
    src/
      components/            shared UI and app shell
      features/              feature-specific UI modules
      hooks/                 shared React hooks
      layouts/               authenticated layout
      lib/                   API/auth/form/domain helpers
      pages/                 route pages
  docs/                      project documentation
```

## Backend Files To Know

### Runtime
- `backend/src/app.ts`: Express app, middleware, and router mounting
- `backend/src/index.ts`: server bootstrap
- `backend/src/config/env.ts`: environment loading and defaults
- `backend/src/db/index.ts`: Drizzle database connection
- `backend/src/db/schema.ts`: source of truth for database tables

### Shared backend helpers
- `backend/src/lib/access-control.ts`: RBAC and authorization middleware
- `backend/src/lib/api-response.ts`: response envelope helpers
- `backend/src/lib/audit-log.ts`: audit log helper
- `backend/src/lib/http-error.ts`: typed HTTP errors
- `backend/src/lib/auth.ts`: Better Auth configuration

### Middleware
- `request-id.middleware.ts`
- `request-logger.middleware.ts`
- `require-org-context.middleware.ts`
- `validate-request.middleware.ts`
- `external-api-auth.middleware.ts`
- `external-rate-limit.middleware.ts`
- `error.middleware.ts`
- `not-found.middleware.ts`

### Business modules
- `product`: product CRUD, active flag, price audit
- `category`: category CRUD and tree-style UI support
- `stock`: immutable stock transaction history and `currentStock` updates
- `customer`: CRM list/detail with ownership scope
- `order`: list/filter/detail/POS create/status transitions
- `cashflow`: income/expense records and sync helpers
- `public-order`: public catalog and order creation/status
- `api-key`: internal API key lifecycle
- `external`: API key protected product/order endpoints
- `workspace`: member, department, and job role services; frontend now covers profile/structure admin, but membership lifecycle is still limited

## Frontend Files To Know

### App shell
- `frontend/src/App.tsx`: route registration and lazy loading
- `frontend/src/layouts/DashboardLayout.tsx`: authenticated shell
- `frontend/src/components/app-sidebar.tsx`: sidebar navigation
- `frontend/src/components/nav-main.tsx`: sidebar group rendering
- `frontend/src/components/nav-user.tsx`: user menu
- `frontend/src/components/team-switcher.tsx`: organization switcher

### Shared UI
- `page-header.tsx`
- `empty-state.tsx`
- `state-panel.tsx`
- `status-pill.tsx`
- `components/ui/*`: shadcn-style primitives

### Feature modules
- `frontend/src/features/products`
  - `useProductLogic.ts`
  - `CategorySidebar.tsx`
  - `ProductToolbar.tsx`
  - `ProductDataTable.tsx`
  - `ProductFormDialog.tsx`
  - `DeleteConfirmDialog.tsx`
- `frontend/src/features/system`
  - `ApiKeysManager.tsx`

### Key pages
- `Dashboard.tsx`
- `Products.tsx`
- `Stock.tsx`
- `Customers.tsx`
- `CustomerDetail.tsx`
- `Orders.tsx`
- `OrderCreatePos.tsx`
- `OrderDetail.tsx`
- `OrderInvoice.tsx`
- `Cashflow.tsx`
- `PublicOrder.tsx`
- `WorkspaceMembers.tsx`
- `SystemDocuments.tsx`
- `SystemOrganization.tsx`
- `SystemSettings.tsx`
- `SystemAccount.tsx`

## API Routing

Internal routes:
- `/api/v1/products`
- `/api/v1/categories`
- `/api/v1/stocks`
- `/api/v1/customers`
- `/api/v1/orders`
- `/api/v1/cashflow`
- `/api/v1/api-keys`
- `/api/v1/workspace`

Public routes:
- `/api/public/:orgSlug/products`
- `/api/public/:orgSlug/orders`
- public payment/status endpoints under the same public module

External routes:
- `/api/external/products`
- `/api/external/orders`

## Frontend Routes

Authenticated:
- `/`
- `/products`
- `/categories`
- `/stocks`
- `/customers`
- `/customers/:customerId`
- `/orders`
- `/orders/new`
- `/orders/:orderId`
- `/orders/:orderId/print`
- `/cashflow`
- `/settings/documents`
- `/settings/organization`
- `/settings/configuration`
- `/settings/account`
- `/settings/members`
- `/system/api-keys`

Public:
- `/:orgSlug/order`
- `/:orgSlug/order/:orderId`

## Testing

Current automated coverage:
- backend integration test in `backend/src/tests/integration.test.ts`
- covers product/category, stock, customer, orders, cashflow sync, audit logs, external API, API key behavior

Missing coverage:
- frontend component tests
- public order browser flow tests
- Docker smoke test automation
- permission matrix regression tests beyond integration coverage

## Conventions

- business tables must stay organization-scoped
- controllers should parse request and return response, not own business logic
- services own business rules and transaction boundaries
- route files attach `authorize(...)` and validation
- frontend page files should compose UI, not accumulate all mutation/query logic
- new high-risk mutations should either be transactional or explicitly documented as independent writes

# Trevo Codebase Map

## 1. Top-level structure

```text
Trevo/
  backend/
    src/
      app.ts
      index.ts
      controllers/
      db/
      lib/
      middlewares/
      modules/
      routes/
      tests/
      types/
  frontend/
    src/
      App.tsx
      components/
      hooks/
      layouts/
      lib/
      pages/
  docs/
```

## 2. Backend module map

### Core platform

- `controllers/auth.controller.ts`
- `lib/access-control.ts`
- `middlewares/require-org-context.middleware.ts`
- `middlewares/external-api-auth.middleware.ts`
- `middlewares/external-rate-limit.middleware.ts`

### Domain modules

- `modules/category/*`
- `modules/product/*`
- `modules/stock/*`
- `modules/customer/*`
- `modules/order/*`
- `modules/cashflow/*`
- `modules/public-order/*`
- `modules/api-key/*`
- `modules/external/*`
- `modules/workspace/*`

### Routing

- `routes/v1.router.ts`
- internal route group mounted in `app.ts`

## 3. Frontend page map

### Auth/workspace

- `Login.tsx`
- `Register.tsx`
- `Onboarding.tsx`

### Internal dashboard

- `Dashboard.tsx`
- `Categories.tsx`
- `Products.tsx`
- `Stock.tsx`
- `Customers.tsx`
- `CustomerDetail.tsx`
- `Orders.tsx`
- `OrderCreatePos.tsx`
- `Cashflow.tsx`
- `ApiKeys.tsx`

### Public flow

- `PublicOrder.tsx`

## 4. Important API surfaces

### Internal

- `GET/POST/PATCH/DELETE /api/v1/categories`
- `GET/POST/PATCH/DELETE /api/v1/products`
- `GET /api/v1/stocks/quantities`
- `GET/POST /api/v1/stocks/transactions`
- `GET/POST/PATCH/DELETE /api/v1/customers`
- `GET /api/v1/customers/:id`
- `GET/POST /api/v1/orders`
- `PATCH /api/v1/orders/:id/status`
- `GET /api/v1/cashflow/summary`
- `GET /api/v1/cashflow/incomes`
- `GET /api/v1/cashflow/expenses`
- `POST /api/v1/cashflow/sync/*`
- `GET/POST /api/v1/api-keys`
- `POST /api/v1/api-keys/:id/revoke`
- `GET /api/v1/workspace/members`

### Public

- `GET /api/public/:orgSlug/products`
- `POST /api/public/:orgSlug/orders`
- `GET /api/public/:orgSlug/orders/:orderId/status`
- `POST /api/public/:orgSlug/orders/:orderId/payment/init`
- `POST /api/public/payments/mock-callback`

### External

- `GET /api/external/products`
- `POST /api/external/orders`

## 5. Test coverage snapshot

Current integration test covers:

- category create
- product create
- stock-in + quantity check
- customer own/all visibility
- order create
- invalid order completion before shipping/payment
- shipping stock side-effect
- paid -> income side-effect
- own-scope access denial
- cashflow sync idempotency
- workspace member list endpoint

Main test file:

- `backend/src/tests/integration.test.ts`

## 6. Known high-value refactor areas

1. order detail page instead of status-only modal
2. workspace/member management UI
3. invoice print/export
4. route-level code splitting for frontend
5. broader integration coverage for public/external flows

## 7. Definition of done for future module changes

1. business rule is enforced in backend service layer
2. API contract is typed in `frontend/src/lib/api-client.ts`
3. frontend flow is added or updated
4. integration test is added or updated when the change is high-risk
5. docs are synced in `docs/`

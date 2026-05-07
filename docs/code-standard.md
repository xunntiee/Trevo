# Code Standards

## Stack

- Backend: Node.js, TypeScript, Express
- ORM/database: Drizzle ORM, PostgreSQL
- Auth: Better Auth
- Frontend: React, Vite, React Router, TanStack Query
- UI: Tailwind CSS, shadcn/ui, Radix primitives
- Validation: Zod

## Naming

- files and folders: `kebab-case`
- React components: `PascalCase`
- variables and functions: `camelCase`
- constants: `UPPER_SNAKE_CASE`
- SQL tables and columns: `snake_case`

## Backend Rules

Module shape:

```text
module-name/
  module.route.ts
  module.controller.ts
  module.service.ts
  module.validation.ts
```

Responsibilities:
- route: mount middleware, authorization, validation, and controller
- controller: read request context, call service, return response
- service: own business logic, queries, transactions, and domain errors
- validation: Zod schemas for params, query, and body

Avoid:
- large business logic in controllers
- raw SQL when Drizzle query builder is clear enough
- multi-table writes outside transactions
- returning inconsistent response shapes from internal controllers

## API Contract

Internal prefix:
- `/api/v1`

Required internal headers:
- `x-organization-id`
- `x-user-id`

External auth:
- `x-api-key`

Success shape:

```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

Error shape:

```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "Insufficient permissions",
    "details": {},
    "requestId": "..."
  }
}
```

## Data Rules

- business tables must be scoped by `organization_id`
- stock transactions are immutable
- `products.currentStock` must be updated in the same transaction as stock movements
- paid order to income sync must be idempotent
- stock-in to expense sync must be idempotent
- order status transitions must be validated before write
- completed order cannot bypass payment/shipping requirements
- internal guest orders must still store recipient information
- audit important mutations near the transaction that changed data

## RBAC Rules

Roles:
- `owner`: full organization access
- `member`: own/assigned access for orders and customers; broader operational access for catalog, stock, and cashflow; no API key management

Resources:
- `order`
- `customer`
- `product`
- `category`
- `stock`
- `cashflow`
- `apiKey`
- `workspace`

Implementation rules:
- route-level middleware enforces entry permission
- service-level checks enforce record ownership
- do not move domain transition rules into middleware

## Frontend Rules

- use TanStack Query for server data
- keep heavy query/mutation logic out of page components where it can be isolated
- use shared state components for loading, empty, and error states
- use shadcn primitives before custom UI
- keep dashboard/business pages dense but readable
- avoid nested cards and decorative-only UI
- keep destructive actions behind clear confirmation
- use Zod for high-value forms

## Testing Baseline

Run before handoff:

```bash
npm run build --prefix backend
npm run build --prefix frontend
npm run test --prefix backend
```

For docs-only changes, builds are optional but recommended when docs mention current behavior.

## Documentation Rules

- update docs when architecture, routes, module responsibilities, setup, or demo flow changes
- keep docs concise and current
- avoid documenting planned work as completed
- keep known gaps explicit instead of hiding them

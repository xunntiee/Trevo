# Trevo

Trevo is a serious-demo mini ERP for retail operations. It is inspired by Ritel, but keeps a narrower scope focused on catalog, inventory, customers, orders, cashflow, public ordering, and external API integration.

## Tech Stack

Frontend:
- React 19
- Vite
- TypeScript
- React Router
- TanStack Query
- Tailwind CSS v4
- shadcn/ui and Radix primitives
- Zod
- Recharts

Backend:
- Node.js
- Express
- TypeScript
- Drizzle ORM
- PostgreSQL
- Better Auth
- Zod

## Current Scope

Trevo currently includes:
- authentication and organization context
- owner/member RBAC
- category and product management
- stock transactions with denormalized `products.currentStock`
- customer management
- internal orders and POS order creation
- order detail and print invoice
- cashflow summary, incomes, expenses, and sync helpers
- operations dashboard
- public order flow by organization slug
- API key management and external API
- audit logging for selected critical mutations
- deterministic seed/reset demo data
- Docker Compose demo stack

## Quick Start

Install dependencies:

```bash
npm install
npm install --prefix backend
npm install --prefix frontend
```

Copy environment files:

```bash
copy .env.example .env
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
```

Replace the placeholder values in those copied `.env` files before running the app. The example files are safe-to-publish templates, not deployment-ready secrets.

Start PostgreSQL:

```bash
docker compose up -d postgres
```

Apply migrations and seed demo data:

```bash
npm run db:migrate
npm run demo:seed
```

Start backend and frontend:

```bash
npm run dev
```

## Full Docker Demo

```bash
docker compose up --build -d
docker compose exec backend npm run demo:seed
```

Clean restart:

```bash
docker compose down
docker compose up --build -d
docker compose exec backend npm run demo:seed
```

## Demo Access

- frontend: `http://localhost:5173`
- backend: `http://localhost:4000`
- public order: `http://localhost:5173/trevo-demo/order`

Owner:
- `owner.demo@trevo.local`
- `TrevoDemo123!`

Member:
- `staff.demo@trevo.local`
- `TrevoDemo123!`

External API key:
- `trv_demo_landing_primary_2026`

## Scripts

Root scripts:

```bash
npm run dev
npm run dev:backend
npm run dev:frontend
npm run db:migrate
npm run db:generate
npm run db:push
npm run db:studio
npm run demo:seed
npm run demo:reset
```

Verification:

```bash
npm run build --prefix backend
npm run build --prefix frontend
npm run test --prefix backend
```

## Documentation

Core docs:
- `docs/current-state.md`
- `docs/architecture.md`
- `docs/codebase.md`
- `docs/logic-review.md`
- `docs/roadmap.md`
- `docs/demo-setup.md`
- `docs/project-pdr.md`
- `docs/mvp-scope.md`
- `docs/code-standard.md`
- `docs/usecase-trevo.md`

## Current Status

Trevo is strong enough for thesis defense and a serious stakeholder demo. It is not yet fully production-ready.

Main remaining work:
- backend dashboard aggregation endpoints
- frontend bundle optimization
- browser smoke tests
- payment transaction log
- workspace member invitation/removal flow and granular permission matrix
- Redis/shared rate limiting
- CI/CD and monitoring

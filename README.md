# Trevo

Trevo is a serious-demo mini ERP built with React, Express, Drizzle ORM, and PostgreSQL. The project is inspired by Ritel, but intentionally scoped down to the flows that matter most for a credible retail operations demo.

## Current Scope

Trevo currently covers:
- Auth and organization context
- Owner/member RBAC with own/all scope
- Categories and products
- Stock transactions with denormalized `products.currentStock`
- Customers and assignments
- Internal orders and POS order creation
- Cashflow summary, incomes, and expenses
- Public order flow by organization slug
- API key management and external API access
- Audit logging for critical mutations
- Serious-demo utilities: seed/reset scripts, order detail page, print invoice view, workspace member visibility

## Tech Stack

### Frontend
- React 19
- Vite
- TypeScript
- TanStack Query
- React Router
- shadcn/ui + Radix UI
- Tailwind CSS v4
- Zod
- Sonner
- Recharts

### Backend
- Node.js
- Express
- TypeScript
- Drizzle ORM
- PostgreSQL
- Better Auth
- Zod

## Quick Start

### Option A: Local development

1. Install dependencies:

```bash
npm install
npm install --prefix backend
npm install --prefix frontend
```

2. Copy environment files:

```bash
copy .env.example .env
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
```

3. Start PostgreSQL:

```bash
docker compose up -d postgres
```

4. Apply migrations and seed demo data:

```bash
npm run db:migrate
npm run demo:seed
```

5. Start backend and frontend:

```bash
npm run dev
```

### Option B: Full Docker demo stack

```bash
docker compose up --build -d
```

Then seed the demo data:

```bash
docker compose exec backend npm run demo:seed
```

If you are re-running after compose changes, do a clean restart first:

```bash
docker compose down
docker compose up --build -d
```

## Demo Access

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000`
- Public order page: `http://localhost:5173/trevo-demo/order`

Accounts:
- Owner: `owner.demo@trevo.local` / `TrevoDemo123!`
- Member: `staff.demo@trevo.local` / `TrevoDemo123!`

External API key:
- `trv_demo_landing_primary_2026`

## Useful Scripts

From the repository root:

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

## Recommended Demo Flows

1. Owner flow
- Log in as owner
- Review categories, products, and stock
- Open workspace member view
- Review dashboard and cashflow

2. Staff flow
- Log in as member
- Create an internal order from the POS page
- Open the order detail page
- Update payment/shipping status
- Print invoice

3. Public order flow
- Open `/trevo-demo/order`
- Place a public order
- Initialize mock payment and track status

4. External API flow
- Call `GET /api/external/products`
- Call `POST /api/external/orders` with the seeded API key

## Documentation

Project documentation lives in `docs/`:
- `docs/current-state.md`
- `docs/architecture.md`
- `docs/codebase.md`
- `docs/demo-setup.md`
- `docs/roadmap.md`

## Notes

- Trevo is optimized for serious demo readiness, not heavy production infrastructure.
- The remaining technical debt is documented in `docs/roadmap.md`.

# Demo Setup Guide

## Requirements

- Node.js compatible with the installed dependencies
- npm
- Docker Desktop or a local PostgreSQL instance
- ports available: `4400`, `6517`, `14000`, `17617`, `15433`, `16379`

## Local Development Setup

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

Edit the copied files and replace the placeholder values before you run migrations or start Docker.

Start PostgreSQL:

```bash
docker compose up -d postgres
```

Apply migrations:

```bash
npm run db:migrate
```

Seed demo data:

```bash
npm run demo:seed
```

Start backend and frontend:

```bash
npm run dev
```

## Full Docker Setup

Start all services:

```bash
docker compose up --build -d
```

Seed demo data from the backend container:

```bash
docker compose exec backend npm run demo:seed
```

Clean restart:

```bash
docker compose down
docker compose up --build -d
docker compose exec backend npm run demo:seed
```

## URLs

- frontend: `http://localhost:6517`
- backend: `http://localhost:4400`
- health check: `http://localhost:4400/health/ready`
- public order: `http://localhost:6517/trevo-demo/order`

## Demo Credentials

Owner:
- email: `owner.demo@trevo.local`
- password: `TrevoDemo123!`

Member:
- email: `staff.demo@trevo.local`
- password: `TrevoDemo123!`

Organization:
- slug: `trevo-demo`

External API key:
- `trv_demo_landing_primary_2026`

## Demo Script

### Flow 1: owner operations
1. Log in as owner.
2. Open Dashboard and review revenue, order cadence, attention queue, and stock watchlist.
3. Open Products and review categories, SKUs, and current stock.
4. Open Stock and inspect transaction history.
5. Open System Organization and review member visibility.

### Flow 2: member order
1. Log in as member.
2. Open Orders.
3. Create a new order from POS.
4. Open the order detail page.
5. Update payment/shipping status.
6. Print invoice.

### Flow 3: public order
1. Open `http://localhost:6517/trevo-demo/order`.
2. Add products.
3. Enter customer/recipient details.
4. Submit order.
5. Start VNPay sandbox payment or review the payment handoff flow.

### Flow 4: external API
List products:

```bash
curl -H "x-api-key: trv_demo_landing_primary_2026" http://localhost:4400/api/external/products
```

Create an order:

```bash
curl -X POST http://localhost:4400/api/external/orders ^
  -H "Content-Type: application/json" ^
  -H "x-api-key: trv_demo_landing_primary_2026" ^
  -d "{\"items\":[{\"productId\":\"trevo-demo-prod-paper\",\"quantity\":2}],\"customerName\":\"Landing Demo\",\"customerPhone\":\"0909999999\",\"customerAddress\":\"Ho Chi Minh City\"}"
```

## Troubleshooting

- If seed fails, check `backend/.env` and `DATABASE_URL`.
- If Docker uses stale containers, run `docker compose down` and rebuild.
- If login works but data is missing, run `npm run demo:seed` again.
- If port `15433` is busy, set `POSTGRES_PORT` in root `.env` before running `docker compose up`.
- If frontend cannot call backend, check `frontend/.env` and `VITE_API_BASE_URL`.

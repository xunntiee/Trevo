# Demo Setup Guide

## 1. Install dependencies

From the repository root:

```bash
npm install
npm install --prefix backend
npm install --prefix frontend
```

## 2. Prepare environment files

Copy the example files:

```bash
copy .env.example .env
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
```

The default values are already suitable for local demo use.

## 3. Start PostgreSQL

For local development:

```bash
docker compose up -d postgres
```

For the full demo stack:

```bash
docker compose up --build -d
```

If you already ran an older stack definition, restart cleanly:

```bash
docker compose down
docker compose up --build -d
```

## 4. Apply database migrations

```bash
npm run db:migrate
```

## 5. Seed deterministic demo data

```bash
npm run demo:seed
```

If you want to wipe and reseed the demo dataset manually:

```bash
npm run demo:reset
npm run demo:seed
```

## 6. Start the app

### Local development

```bash
npm run dev
```

### Docker stack

The backend and frontend are already started by `docker compose up --build -d`.

If you used Docker for the whole stack, seed from inside the backend container:

```bash
docker compose exec backend npm run demo:seed
```

## 7. Demo credentials

Owner account:
- email: `owner.demo@trevo.local`
- password: `TrevoDemo123!`

Member account:
- email: `staff.demo@trevo.local`
- password: `TrevoDemo123!`

Organization slug:
- `trevo-demo`

Public order page:
- `http://localhost:5173/trevo-demo/order`

External API key:
- `trv_demo_landing_primary_2026`

## 8. Recommended demo script

### Flow 1: owner catalog and stock
1. Log in as owner
2. Open Products
3. Review category tree and stock values
4. Open Stock and inspect transaction history
5. Open Workspace Members to show assignments

### Flow 2: staff internal order
1. Log in as member
2. Open Orders
3. Create a new order from POS
4. Open the order detail page
5. Update status and print invoice

### Flow 3: public order
1. Open the public order page
2. Add items and submit a public order
3. Initialize the mock payment flow
4. Refresh or poll status

### Flow 4: external API
List products:

```bash
curl -H "x-api-key: trv_demo_landing_primary_2026" http://localhost:4000/api/external/products
```

Create an order:

```bash
curl -X POST http://localhost:4000/api/external/orders \
  -H "Content-Type: application/json" \
  -H "x-api-key: trv_demo_landing_primary_2026" \
  -d "{\"items\":[{\"productId\":\"trevo-demo-prod-paper\",\"quantity\":2}],\"customerName\":\"Landing Demo\",\"customerPhone\":\"0909999999\",\"customerAddress\":\"Ho Chi Minh City\"}"
```

## 9. Troubleshooting

- If `npm run demo:seed` fails, confirm `backend/.env` contains a valid `DATABASE_URL`.
- If Docker was already running with an older Compose definition, run `docker compose down` and rebuild.
- If login works but internal pages show no data, run `npm run demo:seed` again.
- If ports 4000, 5173, or 5433 are busy, free them before starting the demo stack.

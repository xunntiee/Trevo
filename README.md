# Trevo

Hệ thống quản lý bán hàng đa-tổ-chức (multi-organization) cho cửa hàng và doanh nghiệp nhỏ. Một tài khoản người dùng có thể quản lý nhiều cửa hàng độc lập (vd: 1 chủ sở hữu cửa hàng trà + thời trang + linh kiện điện tử) trong cùng một phiên đăng nhập.

**Tính năng**:
- Xác thực + phân quyền (better-auth + job role + scope `all`/`own`)
- Sản phẩm, danh mục, tồn kho với atomic stock decrement
- Khách hàng, đơn hàng, POS với keyboard shortcuts
- Loyalty points + tier (tự sync từ paid orders)
- Public storefront theo `/{orgSlug}/order` slug
- SePay QR payment flow (internal POS + public flow) với outbox pattern
- External API key cho integration B2B
- Dashboard analytics với daily metrics aggregate
- Hoá đơn in (print-friendly), email reset password
- Health checks (DB + Redis readiness), Prometheus metrics, Docker compose

## Stack

- **Backend**: Express, TypeScript, Drizzle ORM, PostgreSQL 15, better-auth, Zod
- **Frontend**: React 19, Vite, TanStack Query, Radix UI, Tailwind CSS v4
- **Queue**: BullMQ trên Redis (email, public-order cleanup, cashflow sync, metrics refresh, payment events)
- **Cache**: Redis (catalog + dashboard)
- **Observability**: Winston structured logs, Prometheus metrics, request IDs, Swagger UI
- **Error tracking**: optional Sentry integration via environment variables
- **Auth**: Better Auth với organization plugin (multi-tenant) + hooks (last-owner guard)
- **Encoding**: Money = `bigint` (whole VND), structured fields = `jsonb`, business timezone `Asia/Ho_Chi_Minh`
- **Testing**: Jest (backend unit), Vitest (frontend unit), integration smoke flows

## Architecture highlights

Patterns đáng chú ý đã triển khai (xem chi tiết ở [TREVO_AUDIT.md](TREVO_AUDIT.md)):

- **Outbox pattern** cho payment callbacks — payment confirm chỉ atomic update payment + orders + insert `payment_events` row; side effects (income, loyalty) chạy ở worker với retry độc lập
- **Soft stock reservation** cho public/gateway orders — pending order không stock-out cứng, chỉ INSERT `stock_reservations` với expires_at; consume khi paid, release khi timeout. Available stock = currentStock - SUM(active reservations)
- **Daily aggregate table** (`order_daily_metrics`) — dashboard giảm từ ~26 query xuống ~3-6 query; refresh async qua BullMQ
- **Atomic conditional UPDATE** cho concurrent state (promotion usedCount, loyalty redeem) — `UPDATE ... WHERE counter >= 1 RETURNING` chống race
- **Timezone-aware aggregation** — `date(col AT TIME ZONE 'Asia/Ho_Chi_Minh')` ở mọi day-bucket, đảm bảo đơn 6h sáng VN không bị tính sang ngày trước
- **Vietnamese unaccent search** — Postgres `unaccent` extension, helper `unaccentIlike` cho customer/product/order/supplier search
- **Defense-in-depth org isolation** — middleware verify session user là member của `x-organization-id` trước mọi internal API call

## Ports

- Backend dev: `http://localhost:4400`
- Frontend dev: `http://127.0.0.1:6517`
- Backend Docker: `http://localhost:14000`
- Frontend Docker: `http://localhost:17617`
- PostgreSQL from host: `localhost:15433`
- Redis from host: `localhost:16379`
- Mailpit SMTP from host: `localhost:11025`
- Mailpit inbox UI: `http://localhost:18025`

## Quick Start

```bash
git clone <repository-url>
cd Trevo
npm install
npm install --prefix backend
npm install --prefix frontend
cp .env.example .env
cp backend/.env.example backend/.env
```

## Run In Dev

1. Start local infrastructure:

```bash
docker compose up -d postgres redis mailpit
```

2. Run migrations:

```bash
npm run db:migrate
```

3. Start backend and frontend:

```bash
npm run dev
```

Useful URLs:

- Backend: `http://localhost:4400`
- Frontend: `http://127.0.0.1:6517`
- Liveness: `http://localhost:4400/health/live`
- Readiness: `http://localhost:4400/health/ready`
- Combined health: `http://localhost:4400/health`
- Swagger UI: `http://localhost:4400/docs`
- OpenAPI JSON: `http://localhost:4400/docs/openapi.json`
- Prometheus metrics: `http://localhost:4400/metrics`
- Mail inbox (Mailpit): `http://localhost:18025`

## Run With Docker

Bring up the full stack:

```bash
npm run docker:up
```

Equivalent:

```bash
docker compose up -d
```

Docker flow:

- `postgres` starts first
- `redis` starts for catalog cache
- `mailpit` starts for local SMTP testing
- `migrate` runs once and exits `0` after applying migrations
- `backend` starts only after `migrate` succeeds
- `frontend` starts after `backend` is healthy
- uploaded files persist in the named Docker volume `trevo-uploads`

Useful Docker commands:

```bash
npm run docker:migrate
npm run docker:down
```

Equivalent manual commands:

```bash
docker compose run --rm migrate
docker compose down
```

Docker URLs:

- Frontend: `http://localhost:17617`
- Backend: `http://localhost:14000`
- Liveness: `http://localhost:14000/health/live`
- Readiness: `http://localhost:14000/health/ready`
- Combined health: `http://localhost:14000/health`
- Swagger UI: `http://localhost:14000/docs`
- Prometheus metrics: `http://localhost:14000/metrics`
- Mail inbox (Mailpit): `http://localhost:18025`

## Production Deployment

Trevo includes a basic production deployment path for a single VPS with Docker
Compose, Caddy, real SMTP, and two subdomains:

- `app.example.com`
- `api.example.com`

Files:

- [`.env.production.example`](/d:/Trevo/.env.production.example)
- [`backend/.env.production.example`](/d:/Trevo/backend/.env.production.example)
- [`docker-compose.prod.yml`](/d:/Trevo/docker-compose.prod.yml)
- [`deploy/Caddyfile`](/d:/Trevo/deploy/Caddyfile)
- [`docs/deploy-production.md`](/d:/Trevo/docs/deploy-production.md)

Bring up the production stack:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

Important:

- replace every placeholder secret before deploy
- use a real SMTP provider
- optionally configure `SENTRY_DSN` for production error tracking
- do not use Mailpit in production
- point `APP_BASE_URL` and `FRONTEND_BASE_URL` to real HTTPS domains

## Seed Demo Data

```bash
npm run demo:seed
```

Demo accounts:

- Owner: `owner.demo@trevo.local` / `TrevoDemo123!`
- Member: `staff.demo@trevo.local` / `TrevoDemo123!`

Reset demo data:

```bash
npm run demo:reset
```

## Root Scripts

```bash
npm run dev
npm run db:migrate
npm run demo:seed
npm run docker:up
npm run docker:migrate
npm run docker:down
npm run loadtest:smoke
npm run loadtest:public
npm run loadtest:report
npm run cachetest:redis
npm run test
npm run test:flows
```

## Environment

### Root `.env`

Used by Docker Compose:

- `DB_PASSWORD`
- `BETTER_AUTH_SECRET`
- `PUBLIC_PAYMENT_SECRET`
- `REDIS_URL`

For a real deployment, start from [`.env.production.example`](/d:/Trevo/.env.production.example).

### Backend `backend/.env`

Important variables:

- `DATABASE_URL`
- `PORT`
- `APP_BASE_URL`
- `BETTER_AUTH_SECRET`
- `CORS_ORIGINS`
- `TRUSTED_ORIGINS`
- `PUBLIC_PAYMENT_SECRET`
- `PUBLIC_ORDER_TIMEOUT_MINUTES`
- `PUBLIC_ORDER_CLEANUP_INTERVAL_SECONDS`
- `EXTERNAL_API_RATE_LIMIT`
- `REDIS_URL`
- `SENTRY_DSN`
- `SENTRY_ENVIRONMENT`
- `SENTRY_RELEASE`
- `SENTRY_TRACES_SAMPLE_RATE`
- `CACHE_PUBLIC_PRODUCTS_TTL_SECONDS`
- `CACHE_EXTERNAL_PRODUCTS_TTL_SECONDS`
- `CACHE_EXTERNAL_CATEGORIES_TTL_SECONDS`
- `LOG_LEVEL`
- `AUTH_RATE_LIMIT_MAX`
- `AUTH_RATE_LIMIT_WINDOW_MINUTES`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_SECURE`
- `EMAIL_FROM`
- `FRONTEND_BASE_URL`
- `UPLOAD_DIR`
- `UPLOAD_MAX_SIZE_MB`
- `UPLOAD_PUBLIC_BASE_URL`

See [backend/.env.example](/d:/Trevo/backend/.env.example) for the full template.
For a real deployment, start from [backend/.env.production.example](/d:/Trevo/backend/.env.production.example).

### CI

Trevo already includes a GitHub Actions workflow at
[`.github/workflows/ci.yml`](/d:/Trevo/.github/workflows/ci.yml) that runs:

- backend build
- frontend build
- frontend unit tests
- database migrations
- backend integration tests
- five-flow smoke tests
- Redis cache smoke test
- Docker stack smoke verification

### Forgot Password In Local Dev

Trevo can send reset-password emails through a local Mailpit inbox without any
external SMTP account.

1. Start Mailpit with the dev stack:

```bash
docker compose up -d postgres redis mailpit
```

2. Keep these values in [backend/.env](/d:/Trevo/backend/.env):

```env
SMTP_HOST=127.0.0.1
SMTP_PORT=11025
SMTP_SECURE=false
EMAIL_FROM=Trevo <no-reply@trevo.local>
FRONTEND_BASE_URL=http://127.0.0.1:6517
```

3. Open the Mailpit inbox:

```text
http://localhost:18025
```

4. Submit `Forgot password` in Trevo, then open the reset email from Mailpit.

### Real SMTP Outside Local Dev

For staging/production, replace Mailpit with a real SMTP provider in
[backend/.env.production.example](/d:/Trevo/backend/.env.production.example),
for example:

```env
SMTP_HOST=smtp.brevo.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-smtp-username
SMTP_PASS=your-smtp-password
EMAIL_FROM=Trevo <no-reply@example.com>
FRONTEND_BASE_URL=https://app.example.com
APP_BASE_URL=https://api.example.com
```

### Frontend

- `VITE_API_BASE_URL`

## API Surface

Trevo exposes 3 API groups:

- Internal: `/api/v1/*`
  - session auth via better-auth
  - requires `x-organization-id`
- External: `/api/external/*`
  - protected by `x-api-key`
- Public: `/api/public/*`
  - public storefront routes by org slug

Docs and observability:

- Swagger UI: `/docs`
- OpenAPI JSON: `/docs/openapi.json`
- Metrics: `/metrics`

## Testing

Backend:

```bash
npm run test --prefix backend
npm run test:flows --prefix backend
```

Frontend:

```bash
npm run test:unit --prefix frontend
```

Redis cache verification:

```bash
$env:REDIS_URL="redis://127.0.0.1:16379"
npm run cachetest:redis
```

Loyalty behavior:

- 1 point for each `10,000 VND` of valid paid revenue
- tier is recalculated from paid, non-cancelled orders
- thresholds: `Member` >= 0, `Silver` >= 100, `Gold` >= 300, `Platinum` >= 700

## Load Testing

Trevo includes a lightweight load-test harness for the public catalog route.

Scripts:

```bash
npm run loadtest:smoke
npm run loadtest:public
npm run loadtest:report
```

Details:

- guide: [docs/load-testing.md](/d:/Trevo/docs/load-testing.md)
- JSON output: `backend/tests/load/reports/public-catalog-public.json`
- HTML output: `backend/tests/load/reports/public-catalog-public.html`

## Project Structure

```text
Trevo/
|-- backend/
|   |-- drizzle/
|   |-- src/
|   |   |-- config/
|   |   |-- db/
|   |   |-- docs/
|   |   |-- lib/
|   |   |-- middlewares/
|   |   |-- modules/
|   |   |-- routes/
|   |   |-- scripts/
|   |   `-- tests/
|   `-- Dockerfile
|-- frontend/
|   `-- src/
|       |-- components/
|       |-- features/
|       |-- hooks/
|       |-- lib/
|       `-- pages/
|-- docs/
|-- docker-compose.yml
`-- README.md
```

## Troubleshooting

### Backend cannot connect to PostgreSQL

```text
Error: connect ECONNREFUSED 127.0.0.1:15433
```

Check:

```bash
docker compose up -d postgres
```

If you need a different host port, set `POSTGRES_PORT` in root `.env` before starting Docker.

### Migrations are missing

```text
Error: relation "user" does not exist
```

Run one of:

```bash
npm run db:migrate
docker compose run --rm migrate
```

### Backend starts in Docker but immediately stops

Check:

- `BETTER_AUTH_SECRET` is set
- `PUBLIC_PAYMENT_SECRET` is set
- `backend` image is rebuilt after Dockerfile changes

Logs:

```bash
docker logs trevo-backend
```

### Port 4400 or 14000 is already in use

```powershell
netstat -ano | findstr :4400
netstat -ano | findstr :14000
taskkill /PID <PID> /F
```

### Reset Docker database

```bash
docker compose down -v
docker compose up -d postgres
docker compose run --rm migrate
npm run demo:seed
```

`docker compose down -v` also removes the upload volume. Omit `-v` if you want
to keep uploaded files.

## Additional Docs

- Start here: [docs/README.md](/d:/Trevo/docs/README.md)
- Load testing: [docs/load-testing.md](/d:/Trevo/docs/load-testing.md)
- Phase D planning: [docs/phase-d-business-roadmap.md](/d:/Trevo/docs/phase-d-business-roadmap.md)

## License

MIT

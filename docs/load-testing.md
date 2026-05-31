# Load Testing

Trevo includes a lightweight, dependency-free load test harness for Phase C.
It targets the public storefront catalog because that path is read-heavy,
requires no session bootstrapping, and avoids external API rate limiting.

## Prerequisites

1. Start PostgreSQL and backend.
2. Seed demo data so the default `trevo-demo` slug exists.

```bash
docker compose up -d postgres
npm run db:migrate
npm run demo:seed
npm run dev:backend
```

If you already run the full Docker stack:

```bash
docker compose up -d
npm run demo:seed
```

## Scripts

```bash
npm run loadtest:smoke
npm run loadtest:public
npm run loadtest:report
```

## Default behavior

- `loadtest:smoke`
  - `5` virtual users
  - `2` iterations per user
  - preflight checks:
    - `/health/live`
    - `/health`
    - `/api/public/trevo-demo/products`

- `loadtest:public`
  - `100` virtual users
  - `10` iterations per user
  - total planned requests to the public catalog: `1000`

- `loadtest:report`
  - reads `backend/tests/load/reports/public-catalog-public.json`
  - writes `backend/tests/load/reports/public-catalog-public.html`

## Custom target and org slug

PowerShell:

```powershell
$env:LOADTEST_TARGET = "http://127.0.0.1:4000"
$env:LOADTEST_PUBLIC_ORG_SLUG = "trevo-demo"
npm run loadtest:public
```

## Metrics captured

The JSON report includes:

- total requests
- success count
- failure count
- success rate
- total duration
- throughput in requests per second
- min / avg / p50 / p95 / p99 / max latency

## Report outputs

Generated files are stored in:

```text
backend/tests/load/reports/
```

Use these artifacts in the thesis defense:

1. the raw JSON report
2. the generated HTML summary
3. the `/metrics` endpoint snapshot during the run

# Production Deploy Guide

This guide is the production deployment path for Trevo core on a single VPS
with Docker Compose and two subdomains:

- `app.example.com` for the frontend
- `api.example.com` for the backend

External storefronts such as Tea Station are deployed as separate apps. They
connect to Trevo through org-scoped API keys; Trevo production env should not
store per-storefront API keys or deployment variables.

## 1. Prepare the server

- Ubuntu 22.04 or 24.04
- Docker Engine
- Docker Compose
- ports `80` and `443` open

## 2. Prepare DNS

Point both subdomains to the same public server IP:

- `app.example.com`
- `api.example.com`

## 3. Prepare production env files

Copy the example files:

```bash
cp .env.production.example .env.production
cp backend/.env.production.example backend/.env.production
chmod +x deploy/backup-production.sh deploy/restore-production.sh
```

At minimum, replace:

- `APP_DOMAIN`
- `API_DOMAIN`
- `DB_PASSWORD`
- `BETTER_AUTH_SECRET`
- `PUBLIC_PAYMENT_SECRET`
- `SENTRY_DSN` if you want production error tracking
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASS`
- `EMAIL_FROM`
- `SEPAY_BANK_CODE` optional fallback
- `SEPAY_BANK_ACCOUNT` optional fallback
- `SEPAY_ACCOUNT_NAME` optional fallback
- `SEPAY_WEBHOOK_API_KEY` optional fallback

Important:

- do not keep `localhost`
- do not keep `ngrok`
- do not use Mailpit in production
- use a real SMTP provider
- prefer configuring SePay bank account + webhook secret per workspace in
  `System Settings` after the first owner signs in

## 4. Bring up the production stack

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

The production stack includes:

- `postgres`
- `redis`
- `migrate`
- `backend`
- `frontend`
- `caddy`

`Caddy` terminates HTTPS and proxies:

- `https://app.example.com` -> `frontend:7617`
- `https://api.example.com` -> `backend:4000`

For external storefront deployment, see
[`external-integrations.md`](./external-integrations.md).

If you want Trevo Caddy to route extra hostnames for separate apps on the same
VM, place those routes under `deploy/external/*.caddy` and make sure the target
containers join the shared Docker network `trevo-edge`.

## 4b. Release pipeline via GitHub Actions

Trevo now includes a separate release workflow:

- [`.github/workflows/release.yml`](/d:/Trevo/.github/workflows/release.yml)

What it does:

- builds and pushes `backend`, `backend-migrate`, and `frontend` images to `ghcr.io`
- tags images with either:
  - the git tag, for example `v1.0.0`
  - or `sha-<commit>` for manual runs
- can optionally deploy the chosen release to your VPS over SSH

Required repository secrets for deploy:

- `PROD_HOST`
- `PROD_USER`
- `PROD_SSH_KEY`
- `PROD_PATH`

`PROD_PATH` should point to the checked-out Trevo directory on the server, for example:

```txt
/opt/trevo
```

The deploy job calls:

- [deploy/release-compose.sh](/d:/Trevo/deploy/release-compose.sh)

That script pulls the released images and runs:

- `migrate`
- `backend`
- `frontend`
- `caddy`

without rebuilding them on the server.

## 5. Verify after deploy

Check:

- `https://api.example.com/health/live`
- `https://api.example.com/health/ready`
- `https://api.example.com/docs`
- `https://app.example.com`

Then test:

1. login
2. forgot password with real SMTP
3. public order
4. SePay webhook confirmation
5. POS order

## 6. Backups

Trevo now includes production backup helpers:

```bash
./deploy/backup-production.sh
./deploy/restore-production.sh ./backups/<timestamp>/trevo_db.dump ./backups/<timestamp>/uploads
```

Recommended:

- run `backup-production.sh` from cron at least daily
- sync the `backups/` directory to S3/B2 or another off-server storage
- keep at least 30 days of dumps plus upload snapshots

Trevo production volumes in the compose file:

- `trevo-prod-db-data`
- `trevo-prod-uploads`

## 7. Notes

- The current BullMQ workers still run in the backend process. This is good
  enough for a first deployment, but a dedicated worker container is the next
  hardening step.
- Keep `backend/.env.production` out of git.
- `/health/ready` now checks both PostgreSQL and Redis when `REDIS_URL` is configured.

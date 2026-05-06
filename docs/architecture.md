# Architecture

## Overview

Trevo is a modular monolith built for a serious demo of retail operations. It uses a React frontend, an Express backend, and PostgreSQL through Drizzle ORM.

## Runtime topology

### Frontend
- React + Vite SPA
- authenticates through Better Auth client
- sends internal API calls to `/api/v1`
- sends public store calls to `/api/public`
- route-level code splitting for major pages
- shared shell patterns for page headers, empty states, and state panels

### Backend
- Express API server
- Better Auth session + organization plugin
- route-level authorization with `authorize(resource, action)`
- Zod validation at request boundaries
- audit logging for critical mutations

### Database
- PostgreSQL
- Better Auth tables + Trevo domain tables in the same database
- Drizzle schema is the source of truth
- SQL migration files live under `backend/drizzle/`

## Main application boundaries

### Auth and organization
- Better Auth handles user/session/account records
- organization and member tables define tenant membership
- `x-organization-id` and `x-user-id` are used by internal API requests

### Product and inventory
- categories and products are organization-scoped
- product stock is denormalized into `products.currentStock`
- stock transaction history remains immutable in `stock_transactions`
- stock writes update both `stock_transactions` and `products.currentStock` in the same transaction

### Customers and orders
- customers are scoped to an organization and can be assigned to members
- internal orders are created from the POS flow
- public orders are created without internal auth, based on organization slug
- order detail reads customer, assignment, items, organization, and audit timeline together

### Cashflow
- incomes and expenses are separate records
- paid orders map to incomes
- manual stock-in can map to expenses
- sync endpoints recover missing records idempotently

### External API
- API keys are stored hashed
- external requests use `x-api-key`
- rate limiting is applied per API key in memory
- `lastUsedAt` is updated after successful use

## Configuration model

Trevo is now environment-driven.

### Backend env
- `DATABASE_URL`
- `PORT`
- `APP_BASE_URL`
- `CORS_ORIGINS`
- `TRUSTED_ORIGINS`
- `PUBLIC_PAYMENT_SECRET`
- `EXTERNAL_API_RATE_LIMIT`

### Frontend env
- `VITE_API_BASE_URL`

The backend env loader resolves `.env` both from the repository root and from `backend/.env`, so scripts can be run from either location.

## Demo-oriented architecture decisions

These choices are deliberate for demo quality:
- modular monolith instead of microservices
- print-friendly invoice page instead of heavy PDF infrastructure
- in-memory rate limiting instead of Redis
- deterministic seed/reset scripts instead of random fixture generation
- route-level code splitting for major frontend pages

## Remaining production-level work

Not yet implemented:
- shared distributed cache / rate limiter
- background jobs
- deployment monitoring and alerting
- file storage abstraction
- stronger performance budgets for the frontend vendor bundle

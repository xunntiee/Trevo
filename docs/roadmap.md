# Roadmap

## Serious-demo status

Trevo now has the minimum credible surface area for a serious retail operations demo:
- stable setup path
- deterministic demo seed/reset workflow
- catalog, stock, customer, order, cashflow, public order, and external API flows
- order detail and invoice print surfaces
- owner/member visibility and role separation

## Completed hardening work

### UX and surface completion
- product page refactor
- major form validation with Zod
- order detail page
- print-friendly invoice page
- workspace member visibility page
- route-level code splitting for large frontend pages

### Backend and data integrity
- stock denormalization via `products.currentStock`
- transactional stock updates
- API response envelope
- route-level authorization middleware
- audit logging for critical mutations
- external API rate limiting and API key `lastUsedAt`

### Demo operations
- `.env.example` files
- Docker Compose stack
- deterministic demo seed and reset scripts
- startup and demo guide

## Recommended next steps

These are the next pragmatic improvements after the serious-demo baseline.

### High-value next steps
1. Split the remaining large frontend vendor chunk
2. Add workspace member CRUD for owners
3. Add export/download variants beyond browser print
4. Add light dashboard drilldowns by customer or date range

### Production-oriented next steps
1. Replace in-memory rate limiting with Redis-backed state
2. Add CI for builds and backend integration tests
3. Add deployment monitoring and health dashboards
4. Add automated backup and restore workflow

## Non-goals for the next cycle

Do not prioritize these before the items above:
- RFQ
- Contracts
- Attendance
- Document management
- heavy analytics infrastructure
- microservice decomposition

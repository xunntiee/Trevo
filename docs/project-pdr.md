# Project PDR

## Product Positioning

Trevo is a simplified retail operations system inspired by Ritel. It is not a full ERP clone. The product keeps the business flows that matter most for a credible demo:
- catalog
- stock
- customers
- orders
- cashflow
- dashboard
- public order
- external API

## Ritel vs Trevo

### Ritel
- broader mini-ERP surface
- deeper organization, document, RFQ, contract, HR, and finance modules
- mature operational workflows and dense dashboard/reporting patterns

### Trevo
- intentionally smaller
- focused on core retail operations
- optimized for serious demo and thesis defense
- avoids broad modules until the current core is stable

## Ritel Ideas Preserved In Trevo

- owner/member access model
- own/all access scope
- immutable stock movement history
- order lifecycle with stock and cashflow side effects
- public ordering by organization slug
- external API protected by API key
- dashboard as an operational control surface
- system settings area for organization/account/configuration

## Current User Roles

### Owner
- full organization access
- manage catalog, stock, customers, orders, cashflow, API keys, system settings
- view workspace members

### Member
- own/assigned customer and order access
- operational access to product, category, stock, and cashflow
- no API key administration

### Public customer
- browse public catalog
- create public order
- track order/payment status

### External system
- call external endpoints by API key
- list products
- create orders

## Acceptance Criteria

Trevo is serious-demo ready when:
1. owner can demonstrate catalog, stock, dashboard, and system settings.
2. member can create and process an internal order.
3. public customer can create and track an order.
4. external API can be called with a seeded API key.
5. demo data can be reset and seeded repeatedly.
6. frontend/backend builds pass.
7. backend integration tests pass.
8. docs match current behavior.

## Current Weak Points

- dashboard aggregates mostly on the frontend
- external rate limit is in-memory
- payment flow is mock/demo oriented
- workspace member management is not full CRUD
- no frontend smoke tests
- no CI/CD or monitoring story

## Product Recommendation

Do not expand into RFQ, contracts, attendance, or document management yet. The next product work should make the existing system more reliable:
- backend dashboard endpoints
- frontend bundle optimization
- browser smoke tests
- member administration
- payment transaction logging
- production deployment hardening

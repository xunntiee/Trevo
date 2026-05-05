# Trevo Project PDR

## 1. Thesis framing

Trevo is the simplified thesis version of Ritel. The objective is not to clone the whole ERP, but to preserve the most defensible operational logic:

- product and inventory
- customers and orders
- cashflow
- dashboard
- public ordering
- external integration baseline

## 2. Current comparison: Ritel vs Trevo

### Ritel

- broader mini-ERP surface
- more mature web workflow coverage
- deeper business modules and operational detail

### Trevo

- smaller, thesis-focused scope
- already supports end-to-end internal/public/external flows
- intentionally defers non-core domains such as RFQ, contracts, attendance, documents

## 3. High-value Ritel ideas already kept in Trevo

1. RBAC owner/member + own/all access
2. immutable stock transaction model
3. order lifecycle with stock side-effects
4. order paid -> income sync
5. public order by org slug
6. API key security controls
7. dashboard summary for defense/demo

## 4. Logic improvements added in this revision

1. internal POS order now stores delivery info consistently
2. guest/internal orders must identify a recipient
3. order completion now requires real shipping/payment progress
4. workspace member list is available for assignee-driven flows
5. dashboard/customer reporting uses real names more reliably
6. order list performance improved by avoiding naive per-row lookups

## 5. Recommended additions that are reasonable for Trevo

These are practical and still aligned with the simplified scope:

1. workspace/member management UI
2. order detail page with full delivery/payment timeline
3. invoice printing/export
4. external API expansion:
   - order detail
   - order status
   - customer sync
5. one optional differentiator:
   - reorder point automation, or
   - POS shift open/close

## 6. Scope boundaries

### In scope

- auth/org context
- RBAC
- category/product
- stock transactions
- customer management
- internal orders
- cashflow sync
- dashboard
- public order
- API key + external API minimum

### Out of scope

- RFQ
- contracts
- attendance
- documents
- full OAuth/SSO server
- full production-grade accounting/reporting suite

## 7. Defense acceptance criteria

1. internal flow works end-to-end
2. public flow works end-to-end
3. external API flow works by API key
4. build/test pass
5. docs match codebase behavior

## 8. Final recommendation

Trevo is no longer missing its MVP core. The right next move is not adding many new modules. The right move is hardening the current flows, improving presentation quality, and adding one carefully chosen differentiator only if time remains.

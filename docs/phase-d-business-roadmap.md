# Phase D Business Roadmap

Phase D is the business-expansion track for Trevo. Unlike Phase C, this phase is
not about scale or observability. It is about turning the current serious demo
into a product with richer retail workflows.

## Status Matrix

| Item | Current status | What already exists | What is still missing | Difficulty | Recommendation |
| --- | --- | --- | --- | --- | --- |
| Loyalty points + tier | implemented v2 | customer has `loyaltyPoints` and `loyaltyTier`; backend recalculates earned points from paid orders; loyalty ledger records earn/revoke/redeem history; customer detail shows loyalty history and tier benefits; customer update API no longer accepts manual loyalty edits; staff can redeem points from customer detail | no automatic reward catalog, no rule variation by channel or segment, no tier-specific redemption rules | medium | keep and deepen |
| Promotion engine | implemented v1 | `promotions` table, coupon code CRUD, fixed/percentage discount, validity window, usage limit, POS apply/preview, order detail promotion display | no stacking rules, no combo/flash sale, no per-customer eligibility, no advanced reporting | medium-high | deepen current feature |
| Supplier management | implemented v1 | `suppliers` table, CRUD page, supplier detail, stock-in by supplier, purchase order draft/receive/cancel, product-to-supplier linkage | no payable workflow, no supplier invoice reconciliation, no supplier analytics/reporting | medium-high | deepen current feature |
| Multi-currency + exchange rate | scaffold only | DB already has payment transaction `currency`; organization metadata has `currencyCode` and `locale` fields | currency formatting is still hardcoded to `VND` in many UI helpers; no exchange rate source; no per-order currency handling | high | roadmap only for now |
| i18n vi/en | not started | organization metadata has `locale` field | no translation library, no message catalogs, no route-level language switch, no locale-aware copy management | medium-high | roadmap only for now |
| Real payment gateway | implemented v1 | VNPay sandbox integration exists for public order and internal POS gateway flow, with callback verification and payment transaction tracking | no production credential rollout, no reconciliation workflow, no retry/settlement handling, no MoMo/ZaloPay | high | harden later if needed |
| VAT e-invoice | not started | print invoice page already exists and organization metadata supports invoice prefix and legal info | no tax-provider integration, no digital signing, no XML/export pipeline, no legal compliance workflow | very high | roadmap only for now |
| Mobile app | not started | responsive web UI already works on mobile browsers for core screens | no React Native app, no mobile auth/session strategy, no offline-first sync for cashier workflow | high | roadmap only for now |

## What Phase D Already Has

### 1. Loyalty is real now

Trevo already has a working loyalty v2 baseline:

- paid, non-cancelled orders are converted into points
- current rule: `1 point / 10,000 VND`
- customer tier is recalculated automatically
- loyalty ledger stores point delta history
- customer detail shows loyalty history
- staff can redeem points manually from customer detail
- customer detail shows tier thresholds and current tier benefits
- tier thresholds:
  - `Member`: `0+`
  - `Silver`: `100+`
  - `Gold`: `300+`
  - `Platinum`: `700+`

This means Phase D has already started, not just planned.

### 2. Promotion is real now

Trevo already has promotion v1:

- `promotions` table
- fixed amount or percentage discount
- validity window
- usage limit
- apply one code per order
- POS preview and validation
- promotion info on order detail/invoice

This is enough for a credible first promotion engine, but not enough for more
advanced retail campaign logic.

### 3. Supplier is real now

Trevo already has supplier v1:

- supplier master data
- supplier CRUD page
- stock-in that records supplier source
- supplier detail with linked products and recent stock-ins
- purchase order draft / receive / cancel workflow
- product-to-supplier linkage now moving from free-text style toward a harder FK-backed model

### 4. Gateway is real now

Trevo already has VNPay v1:

- public order payment initialization
- callback verification
- internal POS gateway payment initialization
- QR/link handoff from POS to gateway

This is enough for sandbox demonstration, but not enough for full operational
reconciliation.

### 5. Currency and locale have metadata only

The organization settings already store:

- `currencyCode`
- `locale`
- `timezone`

But the application still behaves as a VND-first single-currency app.

## Main Gaps

### Loyalty gaps

- no rule variation by sales channel or customer segment
- no reward catalog or voucher conversion workflow
- no tier-specific redemption rules
- no automatic point expiry schedule

### Promotion gaps

- no stacking rules
- no combo/flash sale rules
- no per-customer or per-order eligibility
- no campaign analytics

### Supplier gaps

- no payable workflow
- no supplier invoice reconciliation
- no supplier spend / vendor performance analytics

### Multi-currency gaps

- formatters still hardcode `VND`
- no FX table
- no per-order currency selection
- no reporting normalization across currencies

### Gateway / VAT gaps

- no production reconciliation workflow
- no settlement / payout tracking
- no multi-provider abstraction beyond VNPay
- no tax invoice provider integration
- no compliance workflow for official electronic invoice issuance

## Safest Next Phase D Choice

If only one more Phase D feature should be built before a thesis defense, the
safest order is:

1. `Loyalty redeem + tier benefits`
2. `Promotion engine` v2
3. `Supplier payable / reconciliation`
4. keep the rest as roadmap

Reason:

- all three extend existing modules instead of opening a brand-new surface
- all three can be demonstrated clearly in UI and tests
- they are smaller and safer than VAT, multi-currency, or mobile

## Suggested Scope For Next Work

### Loyalty deepen next

- add reward catalog or voucher conversion flow
- support scheduled expiry rules
- add tier-specific redemption rules
- add loyalty analytics per customer segment

### Promotion engine v2

- support combo / flash-sale rules
- add basic stacking or exclusivity rules
- add per-customer eligibility
- add campaign reporting

## Thesis Positioning

For the thesis, the correct message is:

- Phase D now has loyalty v2
- promotion, supplier, and gateway are already real `v1` features
- currency and locale still remain scaffolds only
- gateway, VAT, and mobile are intentionally deferred because they expand scope
  much faster than they improve demo reliability

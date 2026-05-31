# Phase D Business Roadmap

Phase D is the business-expansion track for Trevo. Unlike Phase C, this phase is
not about scale or observability. It is about turning the current serious demo
into a product with richer retail workflows.

## Status Matrix

| Item | Current status | What already exists | What is still missing | Difficulty | Recommendation |
| --- | --- | --- | --- | --- | --- |
| Loyalty points + tier | implemented v1 | customer has `loyaltyPoints` and `loyaltyTier`; backend recalculates from paid orders; UI shows read-only values | no point history, no redeem flow, no tier benefits, backend still allows manual loyalty edits through customer update API | medium | keep and harden |
| Promotion engine | partial foundation | products already support `promoPrice`, `promoStartAt`, `promoEndAt`; POS supports manual `discountAmount` | no coupon codes, no promotion rules, no combo/flash sale, no validation priority between promotions | medium-high | good next feature |
| Supplier management | partial foundation | products already support `supplierRef` | no `suppliers` table, no CRUD, no supplier detail page, no stock-in by supplier workflow | medium | good next feature |
| Multi-currency + exchange rate | scaffold only | DB already has payment transaction `currency`; organization metadata has `currencyCode` and `locale` fields | currency formatting is still hardcoded to `VND` in many UI helpers; no exchange rate source; no per-order currency handling | high | roadmap only for now |
| i18n vi/en | not started | organization metadata has `locale` field | no translation library, no message catalogs, no route-level language switch, no locale-aware copy management | medium-high | roadmap only for now |
| Real payment gateway | not started | mock public payment flow exists with durable transaction ledger and idempotent callback handling | no VNPay, MoMo, or ZaloPay integration; no real signature verification; no webhook retry policy; no settlement/reconciliation | high | roadmap only for now |
| VAT e-invoice | not started | print invoice page already exists and organization metadata supports invoice prefix and legal info | no tax-provider integration, no digital signing, no XML/export pipeline, no legal compliance workflow | very high | roadmap only for now |
| Mobile app | not started | responsive web UI already works on mobile browsers for core screens | no React Native app, no mobile auth/session strategy, no offline-first sync for cashier workflow | high | roadmap only for now |

## What Phase D Already Has

### 1. Loyalty is real now

Trevo already has a working loyalty v1:

- paid, non-cancelled orders are converted into points
- current rule: `1 point / 10,000 VND`
- customer tier is recalculated automatically
- tier thresholds:
  - `Member`: `0+`
  - `Silver`: `100+`
  - `Gold`: `300+`
  - `Platinum`: `700+`

This means Phase D has already started, not just planned.

### 2. Promotion has a pricing base

Trevo already supports product-level promotional pricing through:

- `promoPrice`
- `promoStartAt`
- `promoEndAt`

This is enough for "single-product scheduled promotion", but not enough for a
real promotion engine.

### 3. Supplier has a schema foothold

Trevo already stores `supplierRef` on products. That is useful as a placeholder,
but it is not supplier management yet because there is no supplier entity or
workflow around purchasing.

### 4. Currency and locale have metadata only

The organization settings already store:

- `currencyCode`
- `locale`
- `timezone`

But the application still behaves as a VND-first single-currency app.

## Main Gaps

### Loyalty gaps

- no loyalty ledger or point history
- no reward redemption
- no rule variation by sales channel or customer segment
- customer APIs should stop accepting manual writes to loyalty fields

### Promotion gaps

- no promotion entity
- no rule engine
- no stacking rules
- no coupon usage tracking
- no per-customer or per-order eligibility

### Supplier gaps

- no supplier master data
- no supplier-product mapping beyond free text
- no purchase order / stock-in source traceability
- no payable workflow

### Multi-currency gaps

- formatters still hardcode `VND`
- no FX table
- no per-order currency selection
- no reporting normalization across currencies

### Gateway / VAT gaps

- no real external payment provider
- no webhook security model beyond mock flow
- no tax invoice provider integration
- no compliance workflow for official electronic invoice issuance

## Safest Next Phase D Choice

If only one more Phase D feature should be built before a thesis defense, the
safest order is:

1. `Promotion engine` v1
2. `Supplier management` v1
3. keep the rest as roadmap

Reason:

- both features fit the existing retail story
- both can be demonstrated clearly in UI
- both are smaller and safer than payment gateway, VAT, or multi-currency

## Suggested Scope For Next Work

### Promotion engine v1

- create `promotions` table
- support `fixed_amount` and `percent` discount
- allow validity window
- apply one promotion code per order
- show discount breakdown in POS and order detail

### Supplier management v1

- create `suppliers` table
- CRUD supplier page
- link product to supplier by `supplierId` instead of free-text `supplierRef`
- optional supplier filter on products and stock-in notes

## Thesis Positioning

For the thesis, the correct message is:

- Phase D has started with loyalty v1
- promotion, supplier, and currency already have data-model or UI footholds
- gateway, VAT, and mobile are intentionally deferred because they expand scope
  much faster than they improve demo reliability

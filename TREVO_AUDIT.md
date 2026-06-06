# Trevo — Technical & Functional Audit

> **Note**: Phần audit gốc bên dưới được giữ nguyên để tham khảo. Section "Implementation Progress" ngay sau đây tổng hợp **34 task** đã thực hiện kể từ audit, có thể dùng làm phụ lục báo cáo.

---

## Implementation Progress — 34 task đã hoàn thành

### Critical fixes (Phần 1 — Senior architect view)

| # | Task | Loại | Files chính |
| --- | --- | --- | --- |
| 1 | Money columns: `doublePrecision` → `bigint` (whole VND), validators thêm `.int()` | Migration 0013 + schema + 5 validators | `db/schema.ts`, validators |
| 2 | TEXT-stored JSON → `jsonb` (audit_logs, organization.metadata, jobRoles.permissions, payment_transactions.*Payload, orders.deliveryInfo) | Migration 0012 + 6 cột | `db/schema.ts` |
| 3 | `require-org-context` middleware: verify session user là member của org (defense-in-depth) | Middleware hardening | `middlewares/require-org-context.middleware.ts` |
| 4 | Split `order.service.ts` (1670 LOC → 1024 LOC) + extract shared payment-provider module | Refactor | `modules/order/order.payment.service.ts` (mới), `lib/payment-providers/*` |
| 5 | `order_daily_metrics` aggregate table — dashboard ~26 query xuống ~3-6 query | Migration 0014 + refresh service | `lib/order-daily-metrics.ts` |
| 6 | Atomic conditional UPDATE cho promotion `usedCount` — chống race condition | Concurrency fix | `modules/order/order.service.ts` |
| 7 | Last-owner guard via better-auth `beforeRemoveMember` + `beforeUpdateMemberRole` hooks | Auth hook | `lib/auth.ts` |
| 8 | Timezone-aware aggregation (`AT TIME ZONE 'Asia/Ho_Chi_Minh'`) | SQL helper | `lib/sql-helpers.ts` + dashboard.service.ts + order-daily-metrics.ts |
| 9 | Async refresh metrics qua BullMQ với jobId dedup + Prometheus counter | Queue + observability | `jobs/client.ts`, `jobs/worker.ts`, `lib/metrics.ts` |
| 10 | **Task A** — Outbox pattern cho payment callbacks (payment_events table, async worker process side effects) | Migration 0016 + lib + worker | `lib/payment-events.ts`, `db/schema.ts`, `jobs/worker.ts` |
| 11 | **Task B** — Stock reservation cho pending public orders (soft reservation, không stock-out cho đến khi paid) | Migration 0017 + lib | `lib/stock-reservation.ts`, `db/schema.ts`, public-order.service.ts, public-order.payment.service.ts |

### Functional bugs (Phần 2 — QA view)

| # | Bug | Fix |
| --- | --- | --- |
| B1 | Double-submit payment init tạo 2 payment_transactions | Dedup window 5s — return URL tx vừa init thay vì replace |
| B2 | Refund-of-refunded tạo expense 2 lần | `paymentStatusTransitions` map: `refunded` là terminal |
| B5 | Customer xoá → orders ref null | Order detail không filter `isNull(deletedAt)` + UI render "(đã xóa)" badge |
| B6 | Stock đi âm khi cancel | Verified — guard `hasOutbound && !hasInbound` đã đúng |
| B7 | Promotion engine accept `at` quá khứ → bypass expired check | Safety net reject `at` > 1 giờ trước now |
| B8 | Empty cart submit qua Ctrl+Enter keyboard shortcut | Frontend guard trong `submitOrder` + double-submit check |
| B9 | Loyalty redeem race condition | Atomic `UPDATE customers SET points = points - X WHERE points >= X RETURNING` |
| B10 | Email enumeration via forgot password | Verified — better-auth + Trevo callback đã đúng (same response, timing simulate, rate limit) |

### Edge cases (Phần 3 — Polish)

| # | Vấn đề | Fix |
| --- | --- | --- |
| B11 | Search tiếng Việt không dấu | Migration 0018 enable `unaccent` extension, helper `unaccentIlike()` apply cho 5 services |
| B12 | Currency overflow trong table cell | Component `<MoneyCell>` với truncate + tooltip |
| B14 | Promotion code case sensitive | `order.validation.ts` thêm `.transform(normalizePromotionCode)` |
| B16 | Pagination instability | Secondary sort `asc(id)` thêm vào 4 list queries |
| B17 | Image upload không check dimension | Install `image-size`, reject ảnh > 4096px |
| B19 | Phone field không validate format | `vnPhoneSchema` + `optionalVnPhoneSchema` (regex VN), apply 7 validation files |

### UX improvements

| # | Việc | Output |
| --- | --- | --- |
| U1 | Cảnh báo khi rời form chưa lưu | Hook `useUnsavedChangesWarning(isDirty)` |
| U2 | Toast dedup tránh spam | Helpers `showError/showSuccess/showInfo/showWarning` với id auto-hash |
| U6 | Input số nguyên chặn input invalid | Component `<IntegerInput>` |
| U7 | Date format thống nhất | `formatDateOnly` + `formatDateInputValue` + `formatDateTime` với timezone explicit |
| U9 | Status pill có icon (chống colorblind) | StatusPill thêm icon lucide-react theo status |
| U10 | Breadcrumb navigation | Component `<PageBreadcrumb>` apply 4 detail pages |
| U11 | Modal đóng khi click outside dirty form | Component `<SafeDialogContent isDirty>` confirm trước khi đóng |
| U14 | Sidebar persist collapsed state | Read cookie ở `useState` init thay vì hardcoded `defaultOpen=true` |

### UX migration widely (Nhóm A — apply helpers toàn codebase)

| Sub-task | Việc | Số chỗ |
| --- | --- | --- |
| A1 | `<Input type="number">` → `<IntegerInput>` | 19 inputs, 8 files |
| A2 | `toast.error/success/...` → `showError/showSuccess/...` | **144 calls, 24 files** |
| A3 | `useUnsavedChangesWarning` + `<SafeDialogContent>` cho form dialogs | 9 file dialogs |
| A4 | `formatDateTime` → `formatDateOnly` cho field date-only | 7 chỗ |

### Encoding + i18n

- Quét + fix toàn bộ chuỗi tiếng Việt không dấu (~50 files), ngoại trừ một số protocol literals và URL slug placeholders
- Verify mojibake = 0 toàn project bằng `node` đọc UTF-8

### NEXIS demo data scripts

- Modular `scripts/nexis/` (đã xoá sau khi data đã trong DB) — reset + 25 sản phẩm + 15 khách + 70 internal orders + 12 public orders + 4 suppliers + 7 PO + 4 promotions + 8 expenses + refresh metrics

### Tổng kết technical debt đã trả

**Schema migrations đã apply** (8 mới so với audit gốc):
- 0012 — jsonb columns
- 0013 — money to bigint  
- 0014 — order_daily_metrics
- 0015 — invitation_fields (đã có sẵn lúc audit)
- 0016 — payment_events outbox
- 0017 — stock_reservations
- 0018 — unaccent extension

**Patterns mới đã đặt nền tảng**:
- Outbox pattern cho atomic state + async side effects
- Soft reservation (vs hard stock-out) cho pending orders
- Daily aggregate table với async refresh
- Atomic conditional UPDATE cho concurrent state changes
- Business timezone-aware aggregation
- Unaccent search Vietnamese
- BullMQ queues: email, public-order-cleanup, cashflow-sync, metrics-refresh, payment-events

**Verify cuối**:
- Backend `tsc --noEmit` clean
- Frontend `tsc -b` clean
- Backend Jest: 6 suites, 21 tests pass
- Frontend Vitest: 4/4 pass

---

## Audit gốc (giữ nguyên để tham khảo)

Scope reviewed: `backend/src/{app.ts, routes, modules/*, lib/*, db/schema.ts, config/env.ts}`, `frontend/src/{App.tsx, pages, lib, features}`, `docker-compose.yml`, `docs/{architecture,roadmap,phase-d-business-roadmap}.md`, package manifests, migration set. Stats: backend ~30 modules; biggest files are [order.service.ts (1670 LOC)](backend/src/modules/order/order.service.ts), [public-order.service.ts (1553 LOC)](backend/src/modules/public-order/public-order.service.ts), [Dashboard.tsx (956 LOC)](frontend/src/pages/Dashboard.tsx), [OrderCreatePos.tsx (982 LOC)](frontend/src/pages/OrderCreatePos.tsx), [Stock.tsx (853 LOC)](frontend/src/pages/Stock.tsx), [schema.ts (763 LOC)](backend/src/db/schema.ts).

## 1. Overall Architecture Assessment

**Verdict: structurally above average for a thesis/SME product, well below a production ERP.** It's a clean modular monolith — not yet an ERP.

What's sound:
- Three explicitly separated API surfaces (`/api/v1` session, `/api/external` API-key, `/api/public` slug) wired in [app.ts:150-157](backend/src/app.ts:150) — the right shape for an ERP that needs portals + integrations.
- Per-module `route / controller / service / validation` split — matches the convention used in real ERPs (Odoo, ERPNext) at a small scale. See [modules/order/](backend/src/modules/order).
- Multi-tenant via Better Auth `organization` plugin, `x-organization-id` header, `organizationId` foreign key on every domain table with `onDelete: "cascade"` ([schema.ts:201-223](backend/src/db/schema.ts:201)).
- Centralized RBAC matrix with `all/own` scopes, owner short-circuit, job-role-driven permission JSON, legacy member fallback — a real architectural decision, not an afterthought ([lib/access-control.ts](backend/src/lib/access-control.ts), [lib/permission-matrix.ts](backend/src/lib/permission-matrix.ts)).
- Atomic stock decrement via conditional `UPDATE … WHERE current_stock >= |delta|` ([stock.shared.ts:108-149](backend/src/modules/stock/stock.shared.ts:108)) — correct, avoids most overselling races without explicit locks.
- Audit log + payment idempotency keys (unique `(provider, providerTransactionId)` in [schema.ts:643-647](backend/src/db/schema.ts:643)) — real ERP plumbing.
- Observability baked in: Prometheus `/metrics`, structured Winston logs, request IDs, Swagger UI, Docker healthchecks, Redis catalog cache.

Where it stops being ERP-shaped:
- **No accounting backbone.** `incomes`/`expenses` are a flat ledger with two hardcoded categories (`"orders"`, `"stock_in"` — [cashflow.service.ts:24-32](backend/src/modules/cashflow/cashflow.service.ts:24)). A real ERP has Chart of Accounts → Journal Entries → Trial Balance → P&L → Balance Sheet. What you have is bookkeeping spreadsheet.
- **Single warehouse only.** `products.currentStock` is a denormalized scalar ([schema.ts:321](backend/src/db/schema.ts:321)). No `locations`, no transfers, no batches/lots/serials/expiry. That's table-stakes inventory in any ERP.
- **No job/queue layer.** Everything is synchronous in the request thread. Public-order payment timeout cleanup runs in-process (`public-order/public-order.cleanup.ts`).
- **No reporting fabric** beyond the dashboard service. The "RevenueReport" page is a one-off.
- **No webhooks out** — external API is pull-only via API key.
- Backend lives in one Express process; horizontal scaling will hit local-disk `uploads/` and the in-process cleanup interval immediately.

## 2. Feature Completeness vs Mini ERP Expectations

| Domain | Trevo today | Standard Mini ERP (Odoo Community / ERPNext baseline) | Gap |
| --- | --- | --- | --- |
| Auth + RBAC | better-auth, org-scoped, job-role JSON permissions | Multi-company groups, record rules, field permissions | Field-level permissions, record rules beyond `own/all` |
| Products / Catalog | rich product, categories, single supplier FK, pricing fields, promo window | Variants, attributes, BOM, kits, multiple UoM, multi-supplier | **No variants, no BOM, no UoM conversion** |
| Inventory | single-warehouse current_stock, in/out/adjustment, atomic decrement | Multi-warehouse + locations, transfers, lots/serials, batches, valuations (FIFO/AVG) | **Critical missing piece** |
| Purchasing | PO draft/receive/cancel, supplier FK | RFQ → PO → GRN → Vendor Bill → Payment, 3-way match | No bills, no 3-way match, no payment reconciliation |
| Sales / POS | Internal POS, public storefront-by-slug, SePay QR flow | Quote → Sales Order → Delivery → Invoice → Payment | Order conflates Quote/SO/Invoice into one entity |
| Customers / CRM | Customer master, debt/credit fields, loyalty points + tiers, assignment | Leads, opportunities, pipelines, activities, comms log | **No CRM funnel — just a customer list** |
| Accounting | flat `incomes`/`expenses` tables synced from orders + stock-in | Chart of accounts, journal entries, double-entry, AR/AP aging, period close | **Not present** — `currentDebt`/`creditLimit` are decorative |
| Tax | `taxCode`, `taxTotal` columns | Tax rules, tax groups, tax reports, e-invoice | `taxTotal` is hardcoded to `0` in `order.service.ts` |
| Promotions | code-based fixed/percentage, validity window, usage limit | Stacking rules, combos, BOGO, customer segments, channels | Roadmap acknowledges |
| HR | departments, job_roles, member_profiles | Employees, attendance, leaves, payroll, expense claims | Schema exists but no transactional HR features |
| Reporting | Dashboard service (5 queries), revenue report page | Configurable reports + scheduled exports + drilldown | One hand-rolled dashboard |
| Documents | Upload to local disk, image URLs on products | Document management, attachments per record, versioning | Single product image, no per-record attachments |
| Notifications | password-reset email only | Templates, triggers, channels (email/SMS/webhook), in-app | Effectively absent |
| Integrations | API-key external API, SePay v1 | Webhooks out, OAuth, scheduled syncs, queue | Pull-only |
| i18n | Vietnamese hardcoded | Per-org locale, message catalogs, currency formatting | Not started (roadmap) |

**Bottom line on completeness:** Trevo is roughly a "sales + light inventory + cashflow tracker." Calling it Mini ERP requires at minimum: multi-location inventory, double-entry accounting backbone, separate quote/order/invoice lifecycle, and an AR/AP aging view.

## 3. What's Working Well — Keep It

1. **Module boundaries and naming.** The `route/controller/service/validation` pattern in every module ([modules/order/](backend/src/modules/order)) is consistent and lets new contributors find things instantly. Don't break it.
2. **Three-surface API design** ([app.ts:150-157](backend/src/app.ts:150)). Internal vs External vs Public is a real ERP need (storefronts, marketplace connectors, internal apps). Keep them separate; don't merge.
3. **Permission matrix as data, not code** ([lib/permission-matrix.ts:48-115](backend/src/lib/permission-matrix.ts:48)). Storing job-role permissions as a normalized matrix means you can later add a UI editor without touching service code.
4. **Atomic stock decrement** in [stock.shared.ts:108-149](backend/src/modules/stock/stock.shared.ts:108). Conditional `UPDATE` is exactly right — never replace with read-modify-write.
5. **Payment idempotency** — unique constraint on `(provider, providerTransactionId)` in [schema.ts:643-647](backend/src/db/schema.ts:643) + `lockInternalOrderTx` row-update trick to serialize callbacks ([order.service.ts:282-316](backend/src/modules/order/order.service.ts:282)). Solid pattern.
6. **Loyalty ledger** is event-sourced ([modules/customer/customer-loyalty.ts](backend/src/modules/customer/customer-loyalty.ts)): tier and points are derivable from `loyalty_ledger`. Resist the urge to make the cached `customers.loyaltyPoints` authoritative.
7. **Redis catalog cache** with prefix-scan invalidation ([lib/cache.ts:133-164](backend/src/lib/cache.ts:133)) and TTL — appropriate for the public storefront read path.
8. **Docker compose ordering** — `migrate` as a one-shot dependency before `backend` ([docker-compose.yml:34-55](docker-compose.yml:34)) is the right shape.
9. **Frontend route-level lazy loading + per-route Suspense fallback** ([App.tsx:11-37](frontend/src/App.tsx:11)). Standard, but well executed.
10. **TanStack Query everywhere with axios retry interceptor on idempotent methods** ([api-client.core.ts:685-726](frontend/src/lib/api-client.core.ts:685)). Good defaults.

## 4. What Needs to Change — Refactor or Redesign

### 4.1 Money is `doublePrecision` (float64) — fix this first

[schema.ts:269-271, 311-320, 397-434, 467-468, 538-547, 593-598, 622](backend/src/db/schema.ts) — every monetary column is `doublePrecision`. This is wrong in any system that does arithmetic on money:

- `0.1 + 0.2 = 0.30000000000000004`. Sum a thousand order lines and the totals will silently drift.
- The dashboard sums millions of order rows in JS as `Number()` — the same problem doubles up.
- Comparisons (`paymentStatus = 'paid'`, totals on invoices) can disagree by epsilon.

**Fix:** migrate to `numeric(14,2)` (PostgreSQL `DECIMAL`) for every money column, or store integer minor units (VND has no fractional unit anyway → just `integer` or `bigint`). For VND specifically, **integer (bigint)** is the cleanest choice and matches QR-transfer/payment-provider style flows cleanly.

### 4.2 `order.service.ts` is 1670 LOC and does too much

[order.service.ts](backend/src/modules/order/order.service.ts) currently handles: list/create/get/update orders, status transitions, payment handoff build, payment-token issuance, payment callback by token AND by providerTxId, internal-payment cleanup, income upsert, loyalty sync trigger, audit logging, delivery info serialization, member assignment validation.

Split into:
- `order.service.ts` — CRUD + status machine only
- `order.payment.service.ts` — payment init / callback / token (currently lines 919-1443)
- `order.delivery.ts` — recipient info builders
- `order.income.ts` — `createIncomeIfMissingTx` and friends (currently lines 354-399)
- Reuse the same payment service from public-order to kill duplication (see 4.3).

### 4.3 Internal + public order have parallel payment-provider code paths

`public-order.service.ts` (1553 LOC) and `order.service.ts` (1670 LOC) both have:
- `getVnpayConfig()` ([order.service.ts:174](backend/src/modules/order/order.service.ts:174) vs [public-order.service.ts:94](backend/src/modules/public-order/public-order.service.ts:94)) — duplicated
- `buildVnpayRedirectTarget` analogues
- Lock-then-finalize transaction patterns
- Payment-token issue/verify wrappers

Two services should not both own payment-provider knowledge. Extract a shared `lib/payment-providers/*.service.ts` module that exposes `init(orderRef)` / `confirm(callback)` and let both order types call it polymorphically.

The schema-level `isPublicOrder` boolean ([schema.ts:553](backend/src/db/schema.ts:553)) sprinkled through every order query is the real smell — you'd be better off either with a single unified order pipeline (preferred) or a separate `public_orders` table (cleaner but more migration work).

### 4.4 Dashboard service does ~20 aggregations per page load

[dashboard.service.ts:144-276](backend/src/modules/dashboard/dashboard.service.ts:144) — `computePeriodMetrics` fires **10 separate aggregation queries** in parallel for the current period. `getDashboardSummaryService` then calls it twice (current + previous), and `getDashboardChartService` ([:489-604](backend/src/modules/dashboard/dashboard.service.ts:489)) fires another 6. One dashboard load ≈ 26 SQL queries, none cached, all hitting the orders table with date predicates.

This works at demo scale and will fall over at ~100k orders. Options ordered by effort:
1. **Quick win:** materialize a daily aggregate table (`order_daily_metrics(date, org_id, revenue, count, …)`) refreshed by a job; dashboard reads from it. One query instead of 26.
2. Add Redis caching on the summary endpoint keyed by `(orgId, from, to)` with short TTL (60s).
3. Combine the 10 per-period aggregates into a single SQL query using conditional `SUM(CASE WHEN …)`. Reduces round trips dramatically.

### 4.5 JSON-as-TEXT in Postgres

[schema.ts](backend/src/db/schema.ts) stores all "structured blobs" as `text("…")`:
- `organization.metadata` (line 71)
- `jobRoles.permissions` (line 143)
- `auditLogs.beforeData / afterData` (lines 721-722)
- `paymentTransactions.requestPayload / callbackPayload` (lines 625-626)
- `orders.deliveryInfo` (line 554)

Switch these to `jsonb`. You get GIN indexing, partial path indexes, and `->>` operators for free. The audit log entity-search will need this when the log grows.

### 4.6 Frontend page files are too big

| File | LOC | Issue |
| --- | --- | --- |
| [OrderCreatePos.tsx](frontend/src/pages/OrderCreatePos.tsx) | 982 | POS, cart, promo, payment init, customer search, discount — one file |
| [Dashboard.tsx](frontend/src/pages/Dashboard.tsx) | 956 | Period control + KPIs + chart + tables + queue lists |
| [Stock.tsx](frontend/src/pages/Stock.tsx) | 853 | Stock list + transaction form + transaction history |
| [Orders.tsx](frontend/src/pages/Orders.tsx) | 814 | Filters + list + bulk actions |
| [PublicOrder.tsx](frontend/src/pages/PublicOrder.tsx) | 512 | OK-ish |

You already use the `features/products/` decomposition pattern ([features/products/{components,hooks,schema,utils}](frontend/src/features/products)) — apply it to every page above 400 LOC.

### 4.7 Permissions are coarse

`view/create/update/delete` × resource × `own/all` is a fine starting matrix but it can't express:
- "Cashier can create orders but not change paid orders"
- "Manager can void but not delete"
- "Accountant can view orders but only edit cashflow"
- "Field-level: can see cost price, can't see customer phone"

Real ERPs need (a) an extra layer of operations beyond CRUD (e.g. `order.confirm`, `order.refund`, `stock.transfer`, `cashflow.reconcile`) and (b) field-level visibility. Don't redesign now — but stop adding CRUD-shaped permissions and start modeling **operations**.

### 4.8 The "income/expense auto-sync" is a substitute for accounting, not accounting

[cashflow.service.ts:83-190](backend/src/modules/cashflow/cashflow.service.ts:83) — `syncOrdersToIncomesService` and `syncStockInToExpensesService` look up missing-link rows and insert from orders / stock. This works for a dashboard but it's a one-way fact stream, not a ledger. A refund/cancel doesn't reverse the income row. A stock-in that's later cancelled doesn't reverse the expense. Re-running sync after deleting an order leaves orphan incomes pointing nowhere.

If you keep this as the accounting layer, at minimum:
- Make the relationship one-to-one with a real FK + `ON DELETE CASCADE` (currently `referenceId` is just text).
- Emit reversing entries on cancel/refund.

Better: design a tiny double-entry GL behind the same cashflow UI.

### 4.9 Validation envelope

`createOrderBodySchema` etc. are good, but **none** of the services trust just the validation result — they re-check existence, ownership, scope, transitions inside the service. That's fine, but the service signatures take a `userId?: string` (optional) when they universally fail without it. Mark required and let TS enforce it; remove half the `if (!userId)` branches.

## 5. What Should Be Removed

1. **`isPublicOrder` boolean on `orders`** — once you unify the order pipeline (4.3) this discriminator disappears. While it's there, every internal query needs to filter `eq(orders.isPublicOrder, false)` — already a source of bugs.
2. **`salePrice` vs `currentSellingPrice` vs `listPrice` on `products`** ([schema.ts:311-313](backend/src/db/schema.ts:311)). The `normalizePricingState` helper ([product.service.ts:109-122](backend/src/modules/product/product.service.ts:109)) collapses them all to the same value at write time, then reads them back individually. Pick one canonical "selling price" + an optional "compare-at" and delete the rest. The current three-column shuffle is dead weight.
3. **Duplicate API-key page routes**: [App.tsx:89,92](frontend/src/App.tsx:89) registers both `/settings/api-keys` and `/system/api-keys` for `ApiKeysPage`. Remove one.
4. **`/api/v1/uploads` router** if all it does is mirror the static `/uploads` path served from [app.ts:58-64](backend/src/app.ts:58). Worth checking — frequently a redundant adapter.
5. **The `dashboard` folder under `frontend/src/app/`** is empty (`ls` returned no contents). Either delete or stop the layout experiment that left it behind.
6. **`legacyMemberScopedPermissions`** in [permission-matrix.ts:48-115](backend/src/lib/permission-matrix.ts:48). If your roadmap commits to the job-role permission JSON, every existing member should get migrated to an explicit job-role record and this hardcoded fallback can be deleted. Right now it's two parallel sources of truth.
7. **Stray "khoo" line in README.md:55** — looks like a typo committed by mistake.
8. **`backend-local.err.log` / `backend-local.out.log`** in repo root — gitignore these, they shouldn't ride in commits.

## 6. What Should Be Added or Improved

Concrete additions, ordered by ERP impact:

1. **Multi-warehouse inventory** — `locations` table, `stock_levels(product_id, location_id, qty)`, `stock_transfers`. Keeps existing stock-tx model, just adds a dimension.
2. **Quote → Sales Order → Invoice split.** Add `quotations` and `invoices` tables; `orders` becomes the sales-order layer with state transitions to invoice. Each becomes a print artifact.
3. **Goods receipt note + vendor bill + 3-way match** for purchasing. You already have PO; add `goods_receipts` and `vendor_bills` and you have AP.
4. **Minimal double-entry GL** — `accounts`, `journal_entries`, `journal_entry_lines(debit, credit, account_id)`. Replace the income/expense sync with journal posting on order paid / stock-in. Period-close becomes possible.
5. **AR/AP aging report** — buckets (0-30/31-60/61-90/>90) over outstanding invoices/bills. You already have `paymentTermsDays` and `currentDebt` on customers.
6. **Returns/RMA** — `return_orders` against an invoice, with restock + refund + reversing journal entries.
7. **Tax engine** — even a flat-rate VAT (Vietnam ~10%) computed at line level into `taxAmount`/`taxTotal` would beat the current hardcoded `0`. Wire to `taxCode` you already model.
8. **Background job runner** — BullMQ on the existing Redis. Move the public-order cleanup, the income sync, eventual report generation, and email sending out of request threads.
9. **Webhooks out** for external integrations — order.created, order.paid, stock.low. Use the existing API-key model as the auth.
10. **Server-Sent Events or Socket.IO for order/stock changes** — POS pages currently re-poll; an SSE channel scoped to org dramatically reduces dashboard refresh load.
11. **Per-record attachments** — `attachments(entity_type, entity_id, file_url)`. Critical for invoices, vendor bills, POs.
12. **Object storage** for uploads (S3 / MinIO). Current `uploads/` on local disk breaks the moment you run two backend instances.
13. **i18n + currency** — `react-i18next` + `Intl.NumberFormat(locale, {currency})`. Roadmap already lists; do it before features double in number of strings.
14. **Bundle analyzer + manual chunks.** With pages this large, Vite chunk warnings are almost guaranteed at build time. Add `rollup-plugin-visualizer` and configure manualChunks in [vite.config.ts](frontend/vite.config.ts).
15. **Frontend e2e tests** — Playwright on the five flows the integration tests already cover (login → order → pay → invoice). The two 1380+1457 LOC integration files are valuable; mirror at the UI layer.
16. **OpenTelemetry traces** — `prom-client` covers metrics, but a single trace from POS click → payment handoff → webhook confirm → loyalty sync would save days of payment debugging.
17. **Stricter request validation on `x-organization-id`** — confirm the middleware verifies the *current session user* is a member of the claimed org on every request. (Quick check needed in [require-org-context.middleware.ts](backend/src/middlewares/require-org-context.middleware.ts).)
18. **Outbox pattern for payment callbacks** — write the callback into a table, then process it. Currently the callback both writes the payment row and triggers loyalty/income synchronously — failures mid-way leave inconsistent state even with the transaction.

## 7. Performance & Scalability

Concrete bottlenecks visible in code:

1. **Dashboard load is 26 queries** — see 4.4. The single most expensive page in the app.
2. **`listOrdersService` does a customer-search by `ilike` of name/phone/email, limited to 200, then a second `inArray` lookup** ([order.service.ts:530-567](backend/src/modules/order/order.service.ts:530)). At 10k customers this misses matches because of the 200 cap; at 100k it becomes a slow scan. Replace with a real `pg_trgm` GIN index on customer name/phone and join in-query.
3. **N+1 protection is good in [order.service.ts:587-609](backend/src/modules/order/order.service.ts:587)** (parallel fetch of items + customers) — keep doing this pattern in new services.
4. **`getStockQuantitiesService` always loads ALL products' currentStock from DB even when `productIds` is provided** ([stock.service.ts:42-58](backend/src/modules/stock/stock.service.ts:42)) just to compute the "allowed ids" set. With 50k products this is wasted. Move the allowed-org check into the same query that fetches the IDs.
5. **No HTTP cache-control headers** on internal `/api/v1/*` endpoints — every TanStack Query refetch hits the backend in full. Add `Cache-Control: private, max-age=…` selectively for read-only resources.
6. **`Math.random()` for order-number suffixes** ([order.service.ts:166](backend/src/modules/order/order.service.ts:166)) — collisions are rare but possible; the unique constraint on `(org_id, order_number)` means a colliding insert will throw 500. Use `crypto.randomUUID()` and slice, or a counter-backed sequence per org.
7. **Frontend page bundles** — the four 800+ LOC page files mean the first interactive paint after login pays for the full Dashboard module. Lazy-load Dashboard subsections (chart, top-customers, top-products, stock-watchlist) as separate chunks.
8. **`audit_logs` grows linearly with traffic and has no retention policy.** Add a partition-by-month or a scheduled archive-to-cold-storage job before it crosses 10M rows.
9. **`payment_transactions.requestPayload/callbackPayload` are TEXT** — fine until you need to query provider-specific webhook fields at scale. Move to `jsonb` (see 4.5).
10. **No connection pooling tuning visible.** The default `postgres` (postgres.js) client has reasonable defaults; under load test you'll want to set `max` explicitly. Check what your loadtest report shows; consider exposing the setting via `env.ts`.
11. **In-process public-order cleanup tick** ([public-order.cleanup.ts](backend/src/modules/public-order/public-order.cleanup.ts)) — if you ever run more than one backend instance, every replica runs cleanup. Move to a queue job with a leader lock or a single cron worker.

## 8. Priority Action List (top 10, impact × effort ranked)

| # | Action | Why | Effort |
| --- | --- | --- | --- |
| 1 | **Migrate money columns to `bigint` (VND minor unit) or `numeric(14,2)`.** Update services to stop coercing to JS `Number`. | Float money is a silent data-integrity bug that gets worse over time and is hard to fix later. | M (1 migration + DTO updates + ~50 sites) |
| 2 | **Add daily aggregate table + use it for dashboard.** | Cuts the highest-cost page from 26 queries to ~3 and makes the app demoable at realistic data sizes. | M |
| 3 | **Split [order.service.ts](backend/src/modules/order/order.service.ts) and extract a shared payment-provider service.** | Removes the largest correctness risk in the codebase (duplicate payment logic) and unblocks adding future providers like MoMo/ZaloPay. | M-L |
| 4 | **Add multi-warehouse inventory (`locations` + `stock_levels` keyed by product+location).** | The single largest ERP-readiness gap. Unblocks transfers, multi-store demos, batch/lot later. | L |
| 5 | **Introduce a minimal double-entry GL (accounts + journal_entries + lines) and have order-paid / stock-in post to it.** Keep `incomes/expenses` as a denormalized read-view if you want; make GL the source of truth. | Turns the app from "sales tracker" into something defensible as ERP. Unlocks AR/AP aging, P&L, period close. | L |
| 6 | **Decompose the 4 frontend page files >800 LOC** into `features/<page>/` mirroring `features/products/`. Start with `OrderCreatePos.tsx`. | Cuts review pain, unlocks unit tests, reduces re-render scope. | M (mechanical) |
| 7 | **Convert all TEXT-stored JSON columns to `jsonb`** (`audit_logs.*Data`, `*.metadata`, `payment_transactions.*Payload`, `jobRoles.permissions`). | Enables queryable audit log + flexible org/role config; trivial migration. | S |
| 8 | **Add a Playwright e2e suite for the same five flows already tested in [five-flows.test.ts](backend/src/tests/five-flows.test.ts).** | The integration tests verify the API; nothing verifies the UI doesn't ship broken. Single biggest reliability win for a demo product. | M |
| 9 | **Introduce BullMQ on existing Redis for cleanup, sync, email.** Move public-order cleanup, cashflow sync, and email sending behind it. | Unblocks horizontal scaling, reduces request-thread tail latency, prerequisite for webhooks. | M |
| 10 | **Verify and harden the org-context middleware** ([require-org-context.middleware.ts](backend/src/middlewares/require-org-context.middleware.ts)): every request with `x-organization-id` must prove session user belongs to that org. Add a focused security test. | Multi-tenant data isolation is the one bug that ends a thesis demo *and* a business. Worth the half day. | S |

Honorable mention that didn't make 10: kill the `salePrice`/`currentSellingPrice`/`listPrice` triplet (see §5.2), and drop the empty `frontend/src/app/dashboard` folder.

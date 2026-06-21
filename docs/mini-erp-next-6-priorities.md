# Trevo Mini ERP: Next 6 Priorities

This document turns the "next essential ERP layer" into a Trevo-specific
implementation plan. The goal is not to turn Trevo into a full enterprise ERP.
The goal is to make Trevo clearly recognizable as a lean Mini ERP for SMEs.

## Goal

Trevo already has a strong operational base:

- sales orders
- purchase orders
- stock transactions
- customers
- suppliers
- cashflow
- dashboard analytics
- role and organization control

What Trevo still needs is a clearer ERP-shaped business backbone:

- a more formal sales lifecycle
- a more formal procurement lifecycle
- a finance-lite layer
- inventory by location or branch
- tighter document linkage across modules
- reporting that combines operations and finance

These 6 priorities should be implemented before wider expansion into advanced
ERP domains such as payroll, manufacturing, maintenance, or deep accounting.

## Priority 1: Lightweight Separation Between Quotation and Sales Order

### Why this matters

Trevo currently creates and processes `orders` directly. This is good for
operations, but weak for ERP identity. ERP systems usually show a sales
lifecycle before fulfillment:

- quotation
- confirmed sales order
- delivery / shipping
- invoice / payment

That lifecycle helps outsiders recognize that the system is not just a POS app.

### Current Trevo state

- `orders.status` exists, but it behaves as a single operational lifecycle.
- There is no distinct "pre-sale" stage such as quotation.
- Printing currently emphasizes invoice output, not pre-sale documents.

Relevant files:

- [backend/src/db/schema.ts](/d:/Trevo/backend/src/db/schema.ts)
- [backend/src/modules/order/order.service.ts](/d:/Trevo/backend/src/modules/order/order.service.ts)
- [frontend/src/pages/Orders.tsx](/d:/Trevo/frontend/src/pages/Orders.tsx)
- [frontend/src/pages/OrderDetail.tsx](/d:/Trevo/frontend/src/pages/OrderDetail.tsx)
- [frontend/src/pages/OrderCreatePos.tsx](/d:/Trevo/frontend/src/pages/OrderCreatePos.tsx)

### Lean implementation

Do not create a large new sales stack. Start with one of these two approaches:

Option A: extend the existing `orders` document

- add `documentType`: `quotation` | `sales_order`
- add lightweight fields such as `validUntil`, `quotedAt`, `confirmedAt`
- treat confirmed quotation as a real sales order without duplicating line items

Option B: keep one order table but enrich status

- add statuses such as `quotation`, `confirmed`, `completed`, `cancelled`
- use `status` and `source` together to distinguish POS orders vs quote-driven orders

Recommended for Trevo:

- choose Option A if you want clearer ERP identity
- choose Option B if you want minimal schema changes

### Minimum work to ship

Backend:

- extend validation and status transitions
- allow creating a quotation without immediate payment / shipping expectations
- add confirm action to convert quotation into a sales order
- keep `order_items` and pricing logic shared

Frontend:

- add "Create quotation"
- add quotation badge / filter in order list
- add "Confirm quotation" action in order detail
- add print/export layout for quotation if time allows

### Acceptance criteria

- user can create a quotation
- quotation can be confirmed into a sales order
- quotation is visible separately in filters and detail pages
- Trevo can demonstrate a sales lifecycle beyond direct order creation

## Priority 2: Clarify Purchase Order to Goods Receiving Flow

### Why this matters

Trevo already has `purchase_orders`, but the current flow is still too compressed
for ERP positioning. A recognizable procurement flow should show:

- purchase order created
- supplier order sent / approved
- goods received
- stock updated
- expense or payable recorded

### Current Trevo state

- `purchase_orders.status` only supports `draft`, `received`, `cancelled`
- receiving the PO updates stock and creates an expense record
- there is no intermediate receiving model or partial receipt story

Relevant files:

- [backend/src/db/schema.ts](/d:/Trevo/backend/src/db/schema.ts)
- [backend/src/modules/purchase-order/purchase-order.service.ts](/d:/Trevo/backend/src/modules/purchase-order/purchase-order.service.ts)
- [frontend/src/pages/PurchaseOrders.tsx](/d:/Trevo/frontend/src/pages/PurchaseOrders.tsx)
- [frontend/src/pages/PurchaseOrderDetail.tsx](/d:/Trevo/frontend/src/pages/PurchaseOrderDetail.tsx)

### Lean implementation

Do not jump straight into advanced procurement. First make the flow explicit.

Recommended status model:

- `draft`
- `ordered`
- `partially_received`
- `received`
- `cancelled`

Recommended next step:

- add receipt tracking at line level with `receivedQuantity`
- optionally add a small `purchase_receipts` header later if partial receipt is needed

For a lean Mini ERP, Trevo can start by extending the current PO model:

- `orderedAt`
- `receivedAt`
- `receivedBy`
- per-item `receivedQuantity`

### Minimum work to ship

Backend:

- add new status transitions
- allow "mark as ordered"
- allow receiving some or all quantities
- create stock transactions only for received quantities
- create expense / payable based on received cost, not only on full PO total

Frontend:

- show PO lifecycle as a step-based status timeline
- show ordered quantity vs received quantity
- add receive action with quantity input
- show pending receipt summary in PO detail

### Acceptance criteria

- PO can move beyond draft before final receipt
- user can see what has and has not been received
- stock reflects actual received quantities
- procurement flow feels like a document lifecycle, not just stock-in by another name

## Priority 3: Introduce Minimal Invoice / Accounts Receivable / Accounts Payable

### Why this matters

This is the single most important bridge between "operations system" and
"Mini ERP". Trevo does not need full accounting yet, but it does need a
finance-lite layer.

### Current Trevo state

- `incomes` and `expenses` work as a flat operational ledger
- paid orders can create incomes
- received purchase orders can create expenses
- customers already have `paymentTermsDays`, `creditLimit`, `currentDebt`
- suppliers do not yet have a clear payable story

Relevant files:

- [backend/src/db/schema.ts](/d:/Trevo/backend/src/db/schema.ts)
- [backend/src/modules/order/order.service.ts](/d:/Trevo/backend/src/modules/order/order.service.ts)
- [backend/src/modules/purchase-order/purchase-order.service.ts](/d:/Trevo/backend/src/modules/purchase-order/purchase-order.service.ts)
- [backend/src/modules/cashflow/cashflow.service.ts](/d:/Trevo/backend/src/modules/cashflow/cashflow.service.ts)
- [frontend/src/pages/Cashflow.tsx](/d:/Trevo/frontend/src/pages/Cashflow.tsx)
- [frontend/src/pages/OrderInvoice.tsx](/d:/Trevo/frontend/src/pages/OrderInvoice.tsx)

### Lean implementation

Do not build a full GL first. Build finance-lite documents and balances.

Minimum concepts:

- sales invoice
- vendor bill
- accounts receivable
- accounts payable
- due date
- amount paid
- amount due
- payment status: `unpaid`, `partial`, `paid`, optionally `overdue`

Lean Trevo approach:

- for sales, keep invoice tightly linked to `orders`
- for purchases, keep bill tightly linked to `purchase_orders`
- use one-to-one invoice / bill records rather than full accounting journals

Suggested minimal data fields:

- `invoiceNumber`
- `dueDate`
- `amountPaid`
- `amountDue`
- `billingStatus`

### Minimum work to ship

Backend:

- add invoice and bill metadata
- compute outstanding balances
- update `currentDebt` or derived receivable numbers from invoice state
- expose basic AR/AP summary endpoints

Frontend:

- show invoice status on order detail
- show payable status on purchase order detail
- add AR/AP cards in cashflow or dashboard
- filter by unpaid / partial / paid / overdue

### Acceptance criteria

- Trevo can show what customers still owe
- Trevo can show what the business still owes suppliers
- invoice and bill status are visible next to the source documents
- finance stops feeling like a detached list of incomes and expenses

## Priority 4: Add Inventory by Location, Branch, or Warehouse

### Why this matters

A single `currentStock` number is enough for a store app, but not enough for a
Mini ERP. Even a lean ERP should be able to answer:

- where is the stock?
- which branch or warehouse owns it?
- what moved in or out of which location?

### Current Trevo state

- `products.currentStock` is a single scalar per organization
- `stock_transactions` do not carry branch or location
- reservations are org-level, not location-aware

Relevant files:

- [backend/src/db/schema.ts](/d:/Trevo/backend/src/db/schema.ts)
- [backend/src/modules/stock/stock.service.ts](/d:/Trevo/backend/src/modules/stock/stock.service.ts)
- [backend/src/modules/stock/stock.shared.ts](/d:/Trevo/backend/src/modules/stock/stock.shared.ts)
- [frontend/src/pages/Stock.tsx](/d:/Trevo/frontend/src/pages/Stock.tsx)

### Lean implementation

Do not build complex WMS. Start with one lightweight location model.

Suggested entities:

- `stock_locations`
  - id
  - organizationId
  - name
  - code
  - type: `warehouse` | `branch` | `storefront`
  - isDefault

- `product_stock_balances`
  - organizationId
  - productId
  - locationId
  - quantity

And extend:

- `stock_transactions.locationId`

Keep `products.currentStock` if you want a fast org-wide aggregate, but treat it
as a derived total from all location balances.

### Minimum work to ship

Backend:

- add location tables
- route stock in / out through a specific location
- compute available stock per location
- keep org-wide `currentStock` synchronized

Frontend:

- add location filter in stock pages
- show stock by location in product detail / stock list
- add location picker for stock adjustments and PO receipt

### Acceptance criteria

- every stock transaction belongs to a location
- PO receipts increase stock in a chosen location
- sales reduce stock from a chosen location
- Trevo can demonstrate branch-aware or warehouse-aware inventory

## Priority 5: Strengthen the Linkage Between Sales, Purchasing, Inventory, and Cashflow

### Why this matters

ERP is not just about more modules. It is about document continuity across
modules. Trevo needs to make those links explicit.

### Current Trevo state

- orders can create stock-outs and incomes
- purchase receiving can create stock-ins and expenses
- the linkage exists, but it is still more technical than visible

### Lean implementation

Trevo should treat each core document as part of a business chain:

Sales chain:

- quotation
- sales order
- invoice
- payment transaction
- income / receivable

Purchase chain:

- purchase order
- goods receipt
- vendor bill
- expense / payable

Inventory chain:

- every stock movement references a business source document
- every document can show its stock impact

### Minimum work to ship

Backend:

- standardize document references across modules
- make source document IDs and types visible and queryable
- expose summary endpoints that join sales, purchasing, stock, and cashflow views

Frontend:

- on order detail, show invoice / payment / stock impact
- on purchase order detail, show receipt / expense / payable impact
- in dashboard, show pending business actions instead of only historical counts

### Acceptance criteria

- users can trace one business document across multiple modules
- managers can see sales, stock, and finance consequences in one flow
- Trevo demonstrates integration instead of isolated feature pages

## Priority 6: Upgrade Reporting to Basic Financial and Management Reporting

### Why this matters

Trevo already has strong operational reporting. The next step is not advanced BI.
It is finance-aware management reporting.

### Current Trevo state

- dashboard is operations-heavy
- cashflow summary exists
- revenue report exists
- no clear AR/AP visibility
- no branch / location-aware inventory reporting yet

Relevant files:

- [backend/src/modules/dashboard/dashboard.service.ts](/d:/Trevo/backend/src/modules/dashboard/dashboard.service.ts)
- [frontend/src/pages/Dashboard.tsx](/d:/Trevo/frontend/src/pages/Dashboard.tsx)
- [frontend/src/pages/RevenueReport.tsx](/d:/Trevo/frontend/src/pages/RevenueReport.tsx)
- [frontend/src/pages/Cashflow.tsx](/d:/Trevo/frontend/src/pages/Cashflow.tsx)

### Lean implementation

Add management views that combine operations and finance-lite:

- revenue
- procurement cost
- cash in / cash out
- receivables due
- payables due
- low stock by location
- gross margin estimate

Suggested dashboard additions:

- pending quotations
- unpaid invoices
- overdue receivables
- unpaid vendor bills
- POs awaiting receipt
- low stock by branch / location

### Minimum work to ship

Backend:

- extend dashboard summary payload
- add basic AR/AP aggregates
- add stock value or gross margin estimate if possible

Frontend:

- add finance-lite KPI cards
- add "attention queue" cards for overdue / pending items
- add a compact management report surface beyond raw transaction lists

### Acceptance criteria

- the dashboard answers both "what happened?" and "what needs attention?"
- finance-lite metrics are visible without leaving the main management surface
- reporting supports an ERP presentation, not just a shop-operations presentation

## Suggested Delivery Order

Implement the 6 priorities in this order:

1. purchase order to goods receiving
2. quotation to sales order
3. invoice / AR / AP minimum layer
4. linkage between sales, purchasing, inventory, and cashflow
5. inventory by location / branch
6. reporting upgrade

Reason:

- procurement and sales lifecycle are the clearest ERP signals
- AR/AP gives Trevo finance-lite credibility quickly
- cross-module linkage turns features into workflows
- location-aware inventory and reporting become more valuable once those flows exist

## Supporting Changes That Should Travel With These 6 Priorities

These are not separate big modules. They are support work that helps the 6
priorities feel coherent.

- rename navigation and modules in ERP language
- standardize document numbers and statuses
- add action-based permissions such as confirm, receive, cancel, complete
- add due date and overdue logic wherever payment is deferred
- add dashboard queues for pending business actions

## Keep Out of Scope During This Layer

Do not expand into these areas while the 6 priorities are still incomplete:

- full accounting / general ledger
- payroll
- manufacturing / BOM / MRP
- maintenance
- asset management
- advanced supply chain planning
- multi-country tax compliance
- enterprise BI

## Final Definition of Success

After these 6 priorities are implemented, Trevo should be demonstrable as:

"A lean Mini ERP for SMEs that connects quotations, sales orders, purchasing,
receiving, inventory, invoicing, cashflow, and management reporting on one
organization-scoped platform."

That is the point where outsiders stop seeing Trevo as only a store management
tool and start recognizing clear ERP characteristics.

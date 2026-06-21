# Trevo AR/AP Plan

This document defines the next finance-lite layer for Trevo: a practical
accounts receivable and accounts payable implementation that fits a lean Mini
ERP for SMEs.

The purpose is not to build full accounting immediately. The purpose is to move
Trevo from:

- sales + stock + cashflow tracker

to:

- sales + purchasing + receivable/payable management on one operational system

---

## 1. Goal

Trevo already has:

- customers
- suppliers
- sales orders
- purchase orders
- stock transactions
- incomes
- expenses
- dashboard analytics
- workspace roles and permissions

Trevo does **not** yet have a real debt workflow:

- customer debt is not derived from sales documents
- supplier payable is not derived from purchasing documents
- due dates and outstanding balances are not first-class operational concepts
- AR/AP aging is missing

This plan introduces a **finance-lite debt layer** without jumping directly to a
full double-entry accounting system.

---

## 2. Current State

Relevant current structures:

- `customers` already has:
  - `paymentTermsDays`
  - `creditLimit`
  - `currentDebt`
- `incomes` already has:
  - `expectedDate`
  - `receivedDate`
- `expenses` already has:
  - `dueDate`
  - `completedDate`
- `purchaseOrders` already exists
- `orders` already exists

Relevant files:

- [backend/src/db/schema.ts](/d:/Trevo/backend/src/db/schema.ts)
- [backend/src/modules/order/order.service.ts](/d:/Trevo/backend/src/modules/order/order.service.ts)
- [backend/src/modules/purchase-order/purchase-order.service.ts](/d:/Trevo/backend/src/modules/purchase-order/purchase-order.service.ts)
- [frontend/src/pages/Customers.tsx](/d:/Trevo/frontend/src/pages/Customers.tsx)
- [frontend/src/pages/CustomerDetail.tsx](/d:/Trevo/frontend/src/pages/CustomerDetail.tsx)
- [frontend/src/pages/Suppliers.tsx](/d:/Trevo/frontend/src/pages/Suppliers.tsx)
- [frontend/src/pages/Cashflow.tsx](/d:/Trevo/frontend/src/pages/Cashflow.tsx)

Current limitation:

- `currentDebt` is manually editable
- debt is not automatically recalculated from unpaid documents
- supplier payable has no visible lifecycle
- incomes and expenses are cashflow records, not true receivable/payable ledgers

So Trevo currently stores some debt-related fields, but **does not yet operate
as a debt-aware business system**.

---

## 3. What "Done" Looks Like

Trevo should support these real business questions:

### Customer receivable

- Which customers are buying on credit?
- How much does each customer still owe?
- Which customer invoices are overdue?
- What is due this week?
- Which customers are near or above credit limit?

### Supplier payable

- Which purchase orders have become payable?
- How much is owed to each supplier?
- Which supplier bills are overdue?
- Which bills are partially paid?

### Operational visibility

- Sales order -> receivable -> payment receipt
- Purchase order -> payable -> payment settlement
- Customer/supplier detail pages show current debt based on documents, not manual input

---

## 4. Recommended Scope

Build this in two layers.

### Layer A: Finance-lite AR/AP

This should be implemented now.

- invoice / bill records
- due date
- paid amount
- outstanding amount
- status: unpaid / partial / paid / overdue
- aging report
- customer debt and supplier debt derived from document state

### Layer B: Real accounting backbone

This can come later.

- chart of accounts
- journal entries
- journal lines
- double-entry posting
- period close
- full P&L / balance sheet

Trevo should **not** jump to Layer B first unless the product is explicitly
moving into accounting software territory.

---

## 5. Recommended Domain Model

Trevo needs explicit commercial debt documents.

### Sales side

Add a sales finance document:

- `receivables`

Each receivable represents an amount the customer owes.

### Purchasing side

Add a purchasing finance document:

- `payables`

Each payable represents an amount the business owes to a supplier.

### Payment allocation

Add allocation tables or records so one payment can settle one or multiple debt
documents.

Recommended:

- `receivable_payments`
- `payable_payments`

This keeps the model simple and avoids forcing `incomes` / `expenses` to become
mixed-purpose accounting tables.

---

## 6. Proposed Schema

### 6.1 `receivables`

Purpose:

- a sales-derived debt document per order/invoice

Suggested fields:

- `id`
- `organizationId`
- `customerId`
- `orderId`
- `documentCode`
- `documentDate`
- `dueDate`
- `currency`
- `totalAmount`
- `paidAmount`
- `outstandingAmount`
- `status`
- `notes`
- `createdBy`
- `createdAt`
- `updatedAt`

Suggested status enum:

- `unpaid`
- `partial`
- `paid`
- `overdue`
- `cancelled`

Rules:

- `outstandingAmount = totalAmount - paidAmount`
- if `outstandingAmount <= 0` -> `paid`
- if `outstandingAmount > 0` and due date has passed -> `overdue`
- if `paidAmount > 0` and still outstanding -> `partial`

### 6.2 `payables`

Purpose:

- a purchasing-derived debt document per supplier bill or PO receipt event

Suggested fields:

- `id`
- `organizationId`
- `supplierId`
- `purchaseOrderId`
- `documentCode`
- `documentDate`
- `dueDate`
- `currency`
- `totalAmount`
- `paidAmount`
- `outstandingAmount`
- `status`
- `notes`
- `createdBy`
- `createdAt`
- `updatedAt`

Suggested status enum:

- `unpaid`
- `partial`
- `paid`
- `overdue`
- `cancelled`

### 6.3 `receivable_payments`

Purpose:

- maps cash receipt to receivable settlement

Suggested fields:

- `id`
- `organizationId`
- `receivableId`
- `incomeId`
- `amount`
- `paidAt`
- `method`
- `notes`
- `createdBy`
- `createdAt`

### 6.4 `payable_payments`

Purpose:

- maps cash payment to payable settlement

Suggested fields:

- `id`
- `organizationId`
- `payableId`
- `expenseId`
- `amount`
- `paidAt`
- `method`
- `notes`
- `createdBy`
- `createdAt`

---

## 7. Recommended Evolution of Existing Fields

### Customers

Keep:

- `paymentTermsDays`
- `creditLimit`

Change:

- `currentDebt` should become **derived**, not manually entered

Recommendation:

- stop allowing manual edit of `currentDebt`
- compute it from `SUM(receivables.outstandingAmount where status != paid/cancelled)`

### Suppliers

Suppliers currently do not have a payable summary field.

Add derived supplier metrics in queries:

- `currentPayable`
- `overduePayable`
- `nextDueDate`

These can stay query-derived at first.

---

## 8. Core Business Flows

## 8.1 Customer credit sale

Scenario:

- Staff creates order
- Payment is not fully collected today

Flow:

1. Create order
2. Compute order total
3. If payment status is `paid`
   - no receivable is needed
   - create cash income as current flow already does
4. If payment status is `pending` or partial
   - create `receivable`
   - set `dueDate = orderDate + customer.paymentTermsDays`
   - initialize `paidAmount`
   - derive `outstandingAmount`
5. Update customer debt summary

### 8.2 Customer partial payment

Flow:

1. User opens receivable or order detail
2. Record cash receipt
3. Create `income`
4. Create `receivable_payment`
5. Recalculate receivable status and outstanding amount
6. Recalculate customer debt

### 8.3 Purchase receipt with payable

Scenario:

- Business receives goods from supplier
- Payment is not made immediately

Flow:

1. Receive purchase order
2. Determine received cost
3. If paid immediately
   - create expense
   - no open payable remains
4. If not paid immediately
   - create `payable`
   - set due date from supplier terms or manual input
5. Update supplier payable summary

### 8.4 Supplier partial settlement

Flow:

1. Open payable or purchase order detail
2. Record outgoing payment
3. Create `expense`
4. Create `payable_payment`
5. Recalculate payable status and outstanding amount

---

## 9. UI Plan

## 9.1 Customer module

### Customer form

Keep editable:

- payment terms
- credit limit

Make read-only / derived:

- current debt

### Customer detail

Add new cards:

- total receivable
- overdue receivable
- next due date
- available credit = credit limit - current debt

Add new tabs:

- `Receivables`
- `Payment history`

### Customer list

Add filters:

- has debt
- overdue
- near credit limit
- over credit limit

Add columns:

- current debt
- overdue amount
- payment terms

## 9.2 Supplier module

### Supplier detail

Add cards:

- total payable
- overdue payable
- next due date

Add tabs:

- `Payables`
- `Payment history`

### Supplier list

Add columns:

- current payable
- overdue payable
- next due date

## 9.3 New pages

Create:

- `Accounts Receivable`
- `Accounts Payable`

These pages should support:

- status filters
- date range
- overdue filter
- aging buckets
- export CSV

## 9.4 Order detail

Add block:

- invoice/receivable status
- due date
- paid amount
- outstanding amount
- button `Record payment`

## 9.5 Purchase order detail

Add block:

- payable status
- due date
- paid amount
- outstanding amount
- button `Record supplier payment`

---

## 10. API Plan

Trevo should add internal endpoints first.

### Receivables

- `GET /api/v1/receivables`
- `GET /api/v1/receivables/:id`
- `POST /api/v1/receivables/:id/payments`
- `POST /api/v1/receivables/:id/write-off` later if needed

### Payables

- `GET /api/v1/payables`
- `GET /api/v1/payables/:id`
- `POST /api/v1/payables/:id/payments`

### Customer / supplier summary

Extend:

- `GET /api/v1/customers`
- `GET /api/v1/customers/:id`
- `GET /api/v1/suppliers`
- `GET /api/v1/suppliers/:id`

to include derived debt/payable summaries.

### Optional action endpoints

Later:

- `POST /api/v1/orders/:id/create-receivable`
- `POST /api/v1/purchase-orders/:id/create-payable`

These are optional if creation is automatically done inside service flows.

---

## 11. Permission Model

Trevo already has workspace-level permissions. Extend them with:

- `receivable.view`
- `receivable.create`
- `receivable.update`
- `receivable.collect`
- `payable.view`
- `payable.create`
- `payable.update`
- `payable.pay`

Suggested access:

- owner/admin: full
- accountant/cashier: view + collect/pay
- sales staff: receivable view for own customers only
- procurement staff: payable view for own purchase orders only

---

## 12. Status Model Recommendation

Trevo should not overload `orders.paymentStatus` forever.

Recommended separation:

### Order

- operational sales document

### Receivable

- financial collection state

That means:

- order can be `confirmed`
- receivable can be `overdue`

This is more ERP-shaped than forcing everything into order status.

Same on purchasing:

- purchase order handles operational receiving state
- payable handles supplier debt state

---

## 13. Reporting

Minimum reporting to ship with v1:

### Receivable aging

Buckets:

- current
- 1-30 days overdue
- 31-60 days overdue
- 61-90 days overdue
- >90 days overdue

Views:

- by customer
- by invoice

### Payable aging

Buckets:

- current
- 1-30 days overdue
- 31-60 days overdue
- 61-90 days overdue
- >90 days overdue

Views:

- by supplier
- by bill

### Management KPIs

Dashboard additions:

- total receivables outstanding
- total payables outstanding
- overdue receivables
- overdue payables
- cash expected in next 7 days
- cash expected out next 7 days

---

## 14. Data Integrity Rules

These are critical.

1. `currentDebt` must not be manual after AR is introduced
2. `outstandingAmount` must always be derived from total minus allocations
3. One payment record must never settle more than the available outstanding amount
4. Cancelled orders must reverse or cancel open receivables
5. Cancelled purchase receipts / bills must reverse or cancel open payables
6. Partial payment must not mark document fully paid
7. Derived summaries on customer/supplier pages must match ledger detail

---

## 15. Migration Strategy

Do not try to backfill every historical row perfectly on day one.

### Phase 1 migration

- create new tables
- keep existing `currentDebt` values temporarily
- start generating receivables/payables only for new transactions

### Phase 2 migration

- backfill recent orders and purchase orders into receivable/payable records
- reconcile customer debt from new source

### Phase 3 cleanup

- remove manual edit of `currentDebt`
- compute customer debt strictly from receivable records

---

## 16. MVP Scope

If Trevo only has one sprint for this, implement exactly this:

### Backend

- add `receivables`
- add `payables`
- add payment allocation tables
- auto-create receivable on unpaid / partially paid order
- auto-create payable on unpaid received PO
- recalc outstanding + status

### Frontend

- customer detail receivable summary
- supplier detail payable summary
- AR list page
- AP list page
- record payment modal

### Reporting

- basic aging buckets

This alone already gives Trevo a much stronger Mini ERP identity.

---

## 17. What Not To Do Yet

Do not do these in the first AR/AP iteration:

- full chart of accounts
- full journal posting engine
- VAT declaration engine
- automatic dunning emails
- multi-currency revaluation
- supplier reconciliation with external bank statements
- invoice PDF redesign unless required for AR workflow

These are later-stage finance features.

---

## 18. Suggested Build Order

### Step 1

Schema + services:

- `receivables`
- `payables`
- allocation tables

### Step 2

Wire order flow:

- unpaid / partial sales create receivable

### Step 3

Wire purchase flow:

- received unpaid PO creates payable

### Step 4

Payment actions:

- collect receivable
- settle payable

### Step 5

UI:

- customer detail
- supplier detail
- AR/AP pages

### Step 6

Reports:

- aging
- due soon
- overdue

---

## 19. Why This Matters for Trevo

Without AR/AP, Trevo is still seen mainly as:

- POS
- inventory tracker
- sales dashboard

With AR/AP, Trevo becomes easier to defend as Mini ERP because it starts to
connect:

- commercial document
- stock movement
- payment timing
- customer/supplier obligation
- operational finance visibility

That is exactly the layer many SME systems need before they ever need full
accounting.

---

## 20. Final Recommendation

Trevo should build **AR/AP before deep accounting**.

Priority order:

1. receivable / payable document layer
2. due date + partial payment + overdue logic
3. aging views and summaries
4. later, if needed, a real GL backbone

If this is implemented well, Trevo will move from:

- "sales + stock app"

to:

- "lean Mini ERP for operations and finance-lite control"

That is the right next step.

# Trevo Use Case Summary

## 1. Main actors

1. `Owner`
   - full internal control of the organization
2. `Member`
   - internal staff working under RBAC scope
3. `Customer`
   - external buyer using the public order page

## 2. Main use cases

### Owner / Member

- login and access workspace
- manage categories
- manage products
- manage stock transactions
- manage customers
- view customer detail and recent orders
- create internal orders from POS page
- update order/payment/shipping status
- filter/search internal orders
- view cashflow
- view dashboard KPI

### Owner only

- manage API keys
- assign work using workspace member list

### Customer

- browse public store products
- create public order
- track public order payment status

## 3. Detailed logic worth documenting in report

1. internal order create
   - choose products
   - choose customer or guest mode
   - choose assignee
   - enter recipient/delivery info
   - choose payment method/status
2. order status update
   - shipping -> stock out
   - return/cancel after shipping -> stock in
   - paid -> income
3. customer detail
   - contact info
   - recent order history

## 4. Recommended UML synchronization

If you redraw the use-case diagrams, reflect these newer behaviors:

- `Tao don hang noi bo (POS)`
- `Xem chi tiet khach hang`
- `Lay danh sach thanh vien to chuc`
- `Gan nguoi phu trach don hang`

# Trevo Use Case Summary

## Actors

### Owner
The owner controls the organization and can access all internal resources.

Main use cases:
- login
- manage organization context
- view dashboard
- manage categories and products
- manage stock transactions
- manage customers
- manage orders
- view cashflow
- manage API keys
- view workspace members
- update system/account settings

### Member
The member is an internal staff user with scoped access.

Main use cases:
- login
- view dashboard
- manage assigned/own customers
- manage assigned/own orders
- create internal POS orders
- update permitted order states
- view catalog, stock, and cashflow surfaces

### Public customer
The public customer does not log in.

Main use cases:
- open public order page by organization slug
- browse public products
- create public order
- initialize payment flow
- track order/payment status

### External system
An external system integrates with Trevo by API key.

Main use cases:
- authenticate using API key
- list products
- create external order

## Core Use Cases To Show In Diagrams

1. Manage catalog
- create/update/delete category
- create/update/deactivate product
- assign product to category
- review current stock

2. Manage stock
- create manual stock-in
- create manual stock-out
- create manual adjustment
- view transaction history
- audit manual stock changes

3. Manage customer
- create/update/delete customer
- assign customer
- search/filter customers
- view customer detail and recent orders

4. Manage internal order
- search/filter orders
- create POS order
- select products
- select customer or guest recipient
- assign responsible member
- update order/payment/shipping status
- view order detail
- print invoice

5. Public order
- browse public catalog
- submit guest order
- track payment/order status

6. External API
- manage API key
- revoke API key
- call external products endpoint
- call external order creation endpoint

## Include/Extend Guidance

Use `include` when a step is mandatory for the main use case.

Examples:
- `Create POS Order` includes `Select Products`
- `Create POS Order` includes `Enter Customer Or Recipient`
- `Manage API Key` includes `Authenticate`

Use `extend` only for optional or conditional behavior.

Examples:
- `Print Invoice` extends `View Order Detail`
- `Revoke API Key` extends `Manage API Key`
- `Mock Payment` extends `Create Public Order`

Do not model CRUD operations as `extend` just because they branch from a management use case. For thesis diagrams, either connect the actor directly to each concrete operation or use `include` from a higher-level use case when every operation is required.

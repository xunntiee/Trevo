# Code Standards - Trevo (Cap nhat 2026-05-05)

## 1. Stack chot

- Backend: Node.js + TypeScript + Express
- ORM: Drizzle + PostgreSQL
- Auth: Better Auth
- Frontend: React + Vite + React Router + TanStack Query
- UI: Tailwind + shadcn/ui

## 2. Quy uoc dat ten

- File/folder: `kebab-case`
- React component: `PascalCase`
- Variable/function: `camelCase`
- Constant: `UPPER_SNAKE_CASE`
- SQL table/column: `snake_case`

## 3. Cac layer backend

Moi module theo mau:

```text
module-name/
  module.route.ts
  module.controller.ts
  module.service.ts
```

Nguyen tac:

- `route`: dinh nghia endpoint
- `controller`: parse request, tra response
- `service`: toan bo business logic
- Khong dat business logic lon trong controller

## 4. API contract

- Prefix: `/api/v1`
- JSON request/response
- Internal headers bat buoc:
  - `x-organization-id`
  - `x-user-id`
- External headers bat buoc:
  - `x-api-key` hoac `Authorization: Bearer <key>`

Format loi:

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Insufficient permissions",
    "requestId": "..."
  }
}
```

## 5. Data rules

- Tat ca bang nghiep vu phai co `organization_id`.
- Ton kho chi tinh tu `stock_transactions`.
- Side-effect order/cashflow phai idempotent.
- Trang thai don hang phai check transition hop le truoc khi update.
- Don guest/no-customer van phai co danh tinh nguoi nhan toi thieu.
- Don `completed` khong duoc bo qua buoc giao hang va thanh toan.

## 6. RBAC rules (hien tai)

Roles:

- `owner`: full access
- `member`: own on `order/customer`, all on `product/category/stock/cashflow`, no access to `apiKey`

Resource map:

- `order`
- `customer`
- `product`
- `category`
- `stock`
- `cashflow`
- `apiKey`

## 7. Security

- API key luu hash, raw key chi tra 1 lan khi create.
- Ho tro revoke + expire + optional IP/origin allow-list.
- Rate limit external API theo key.

## 8. Testing baseline

- Build check:

```bash
npm run build --prefix backend
npm run build --prefix frontend
```

- Integration:

```bash
npm run test --prefix backend
```

## 9. Git + docs

- Commit format: `feat:`, `fix:`, `docs:`, `refactor:`
- Moi thay doi module phai cap nhat docs lien quan trong `docs/`.

# Trevo Use-Case Analysis (Detailed)

## 1. Scope and basis

Use-cases are consolidated from current Trevo codebase and Trevo thesis scope (3 actors).

- Backend modules: `category`, `product`, `stock`, `customer`, `order`, `cashflow`
- Auth + organization flow via Better Auth
- Frontend pages: onboarding, dashboard, categories, products, stock
- MVP scope in `docs/mvp-scope.md`

Legend:

- `Implemented`: available in current code
- `Scope-next`: in current thesis scope but under implementation

## 2. Main actors (3 actors)

1. `Owner (Quan tri/Chu cua hang)`
- Owns organization, full permissions.

2. `Member (Nhan vien)`
- Internal user with granted permissions (`own/all` depending on role).

3. `Customer (Khach hang)`
- External buyer on public order page.

## 3. Use-case catalog

| ID | Use-case | Main actor | Status |
|---|---|---|---|
| UC01 | Dang ky/Dang nhap | Owner, Member | Implemented |
| UC02 | Tao workspace (organization) va dat active organization | Owner | Implemented |
| UC02A | Quan ly thanh vien to chuc | Owner | Scope-next |
| UC03 | Quan ly danh muc (xem/them/sua/xoa) | Owner, Member | Implemented |
| UC04 | Quan ly san pham (xem/them/sua/xoa) | Owner, Member | Implemented |
| UC05 | Ghi nhan giao dich kho (in/out/adjustment) | Owner, Member | Implemented |
| UC06 | Xem ton kho va lich su giao dich kho | Owner, Member | Implemented |
| UC07 | Quan ly khach hang (theo quyen own/all) | Owner, Member | Implemented (API) |
| UC08 | Tao don hang noi bo | Owner, Member | Implemented (API) |
| UC09 | Cap nhat trang thai don hang | Owner, Member | Implemented (API) |
| UC10 | Xem danh sach don hang | Owner, Member | Implemented (API) |
| UC11 | Xem tong quan thu/chi | Owner, Member | Implemented (API) |
| UC12 | Dong bo don da thanh toan -> income | Owner, Member | Implemented (API) |
| UC13 | Dong bo stock-in -> expense | Owner, Member | Implemented (API) |
| UC14 | Xem dashboard KPI (cashflow, categories, products, stock units) | Owner, Member | Implemented |
| UC15 | Quan ly API key (tao/list/revoke) | Owner | Scope-next |
| UC16 | Dat hang cong khai theo cua hang | Customer | Implemented (basic flow) |
| UC17 | Theo doi trang thai thanh toan | Customer | Implemented (polling status) |

## 4. Include/extend conventions used

- Use `<<include>>` only for mandatory shared behavior (example: authenticated internal flows include login context).
- Use `<<extend>>` only for conditional branch (example: cancel/confirm shipping extends update status).
- CRUD use-cases should connect directly from actor; do not force `extend` for every CRUD branch.

## 5. Diagram set (detailed)

PlantUML sources are placed in:

- `docs/usecase/uc-overview.puml`
- `docs/usecase/uc-auth-workspace.puml`
- `docs/usecase/uc-product-category.puml`
- `docs/usecase/uc-stock.puml`
- `docs/usecase/uc-customer.puml`
- `docs/usecase/uc-order.puml`
- `docs/usecase/uc-cashflow.puml`
- `docs/usecase/uc-dashboard.puml`
- `docs/usecase/uc-api-key.puml`
- `docs/usecase/uc-public-order.puml`

You can render them at PlantUML server/editor or any local PlantUML extension.

# Trevo — Hệ thống quản lý bán hàng đa tổ chức

Trevo là nền tảng quản lý bán hàng dành cho cửa hàng và doanh nghiệp vừa & nhỏ, hỗ trợ đầy đủ vòng đời nghiệp vụ từ quản lý sản phẩm, tồn kho, khách hàng, đơn hàng cho đến thanh toán, tài chính và báo cáo điều hành. Hệ thống được xây dựng theo kiến trúc multi-tenant cho phép mỗi tổ chức hoạt động độc lập trên cùng một hạ tầng.

## Mục lục

- [Tính năng chính](#tính-năng-chính)
- [Kiến trúc & Stack công nghệ](#kiến-trúc--stack-công-nghệ)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Yêu cầu hệ thống](#yêu-cầu-hệ-thống)
- [Cài đặt nhanh](#cài-đặt-nhanh)
- [Chạy ở chế độ phát triển](#chạy-ở-chế-độ-phát-triển)
- [Chạy với Docker](#chạy-với-docker)
- [Cấu hình biến môi trường](#cấu-hình-biến-môi-trường)
- [Seed dữ liệu mẫu](#seed-dữ-liệu-mẫu)
- [Tài liệu API](#tài-liệu-api)
- [Tài liệu tham khảo](#tài-liệu-tham-khảo)
- [Khắc phục sự cố thường gặp](#khắc-phục-sự-cố-thường-gặp)

## Tính năng chính

| Nhóm | Chức năng |
|---|---|
| **Xác thực & Phân quyền** | Đăng ký, đăng nhập (better-auth), phân quyền theo vai trò và ma trận quyền 11 resource × 4 action |
| **Tổ chức** | Multi-tenant, mời thành viên qua email, quản lý phòng ban và vai trò công việc |
| **Danh mục & Sản phẩm** | CRUD danh mục phân cấp, sản phẩm với giá khuyến mãi, tồn kho, mã SKU/barcode |
| **Khách hàng** | Phân loại bán lẻ/buôn/phân phối, công nợ, tier khách hàng thân thiết |
| **Đơn hàng** | POS nội bộ, đặt hàng công khai, theo dõi trạng thái đơn/thanh toán/vận chuyển |
| **Thanh toán** | Mock payment gateway với HMAC token (sẵn sàng tích hợp Stripe/VNPay/MoMo) |
| **Tài chính** | Thu chi tự đồng bộ từ đơn hàng và giao dịch kho |
| **Báo cáo** | Dashboard tổng quan, top khách hàng/sản phẩm, biểu đồ doanh thu thời gian thực |
| **API tích hợp** | External API có khóa truy cập, rate limiting, IP/Origin allowlist |

## Kiến trúc & Stack công nghệ

```
┌─────────────────────────────────────────────────────────┐
│  Frontend (React 19 + Vite + TanStack Query)            │
│  Port 5100 (dev) / 7617 (docker)                        │
└────────────────────┬────────────────────────────────────┘
                     │ HTTP/JSON
┌────────────────────▼────────────────────────────────────┐
│  Backend (Express + Drizzle ORM + better-auth)          │
│  Port 4000                                              │
└────────────────────┬────────────────────────────────────┘
                     │ SQL
┌────────────────────▼────────────────────────────────────┐
│  PostgreSQL 15                                          │
│  Port 5433 (local) / 5432 (in-container)                │
└─────────────────────────────────────────────────────────┘
```

### Công nghệ chính

| Lớp | Công nghệ | Phiên bản |
|---|---|---|
| Ngôn ngữ | TypeScript | 5.9.3 |
| Backend framework | Express.js | 4.22.1 |
| ORM | Drizzle ORM | 0.45.1 |
| Database | PostgreSQL | 15-alpine |
| Auth | better-auth | 1.5.2 |
| Frontend framework | React | 19.2.0 |
| Build tool | Vite | 7.3.1 |
| State/Data | TanStack React Query | 5.90.21 |
| UI Components | Radix UI + Tailwind CSS | 4.2.1 |
| Validation | Zod | 4.4.3 |

## Cấu trúc thư mục

```
Trevo/
├── backend/                    Express API + Drizzle ORM
│   ├── src/
│   │   ├── config/             Env validation, app config
│   │   ├── db/                 Schema, migrations
│   │   ├── lib/                Shared utilities (auth, http-error, audit-log)
│   │   ├── middlewares/        CORS, validation, auth, rate-limit
│   │   ├── modules/            Business modules (product, order, customer, ...)
│   │   │   ├── api-key/
│   │   │   ├── cashflow/
│   │   │   ├── category/
│   │   │   ├── customer/
│   │   │   ├── dashboard/
│   │   │   ├── external/       Public API for 3rd-party integration
│   │   │   ├── order/
│   │   │   ├── product/
│   │   │   ├── public-order/   Public storefront ordering
│   │   │   ├── stock/
│   │   │   └── workspace/
│   │   ├── routes/             Route registration
│   │   ├── scripts/            Seed/reset utilities
│   │   ├── tests/              Integration tests
│   │   └── index.ts
│   └── package.json
├── frontend/                   React + Vite + Tailwind
│   ├── src/
│   │   ├── pages/              Page components
│   │   ├── features/           Feature-specific components
│   │   ├── components/         Shared components, UI primitives
│   │   ├── hooks/              Custom hooks
│   │   ├── lib/                Utilities, API client, schemas
│   │   └── main.tsx
│   └── package.json
├── docs/                       Architecture, codebase docs, diagrams
├── docker-compose.yml          One-command full stack startup
├── .env.example                Root env template
└── README.md
```

## Yêu cầu hệ thống

- **Node.js** ≥ 22 (kèm npm)
- **PostgreSQL** ≥ 15 (hoặc Docker Desktop để chạy container)
- **Git**

> Khuyến nghị dùng Docker Desktop để bỏ qua bước cài PostgreSQL thủ công.

## Cài đặt nhanh

```bash
# 1. Clone source
git clone <repository-url>
cd Trevo

# 2. Cài dependencies cho root và 2 workspace
npm install
npm install --prefix backend
npm install --prefix frontend

# 3. Tạo file env
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

## Chạy ở chế độ phát triển

### Bước 1: Khởi động PostgreSQL

```bash
# Cách 1: Docker (khuyến nghị)
docker compose up -d postgres

# Cách 2: PostgreSQL local
# Tạo database 'trevo_db', user 'trevo' với password riêng
# Cập nhật DATABASE_URL trong backend/.env
```

### Bước 2: Chạy migration

```bash
npm run db:migrate
```

### Bước 3: Khởi động backend và frontend song song

```bash
npm run dev
```

- Backend: <http://localhost:4000>
- Frontend: <http://localhost:5100>
- Health check: <http://localhost:4000/ping>
- Swagger UI: <http://localhost:4000/docs>
- OpenAPI JSON: <http://localhost:4000/docs/openapi.json>
- Prometheus metrics: <http://localhost:4000/metrics>

### Bước 4 (tùy chọn): Seed dữ liệu mẫu

```bash
# Seed bộ demo gốc (tạo org "trevo-demo", 2 user, sản phẩm POS)
npm run demo:seed

# Hoặc seed mở rộng dữ liệu cho org NEXIS (idempotent, dùng cho demo đồ án)
npm run demo:nexis
```

Sau khi seed bộ demo gốc, bạn có thể đăng nhập với:

- Owner: `owner.demo@trevo.local` / `TrevoDemo123!`
- Member: `staff.demo@trevo.local` / `TrevoDemo123!`

## Chạy với Docker

Khởi động toàn bộ stack (database + backend + frontend) chỉ với một lệnh:

```bash
docker compose up -d
```

- Frontend: <http://localhost:7617>
- Backend: <http://localhost:4000>
- PostgreSQL: localhost:5433 (external) / postgres:5432 (internal)
- Swagger UI: <http://localhost:4000/docs>
- Prometheus metrics: <http://localhost:4000/metrics>

Dừng và xóa toàn bộ container, volume:

```bash
docker compose down -v
```

## Cấu hình biến môi trường

### Backend (`backend/.env`)

| Biến | Bắt buộc | Mô tả | Mặc định |
|---|---|---|---|
| `DATABASE_URL` | YES | Connection string PostgreSQL | — |
| `PORT` | | Cổng HTTP backend | `4000` |
| `APP_BASE_URL` | | URL gốc của backend | `http://localhost:4000` |
| `CORS_ORIGINS` | | Danh sách origin được phép (CSV) | localhost:5100,5173,7617 |
| `TRUSTED_ORIGINS` | | Origin tin cậy cho better-auth | (giống CORS) |
| `PUBLIC_PAYMENT_SECRET` | YES | HMAC secret cho mock payment token | — |
| `PUBLIC_ORDER_TIMEOUT_MINUTES` | | Thời gian hết hạn đơn công khai | `15` |
| `PUBLIC_ORDER_CLEANUP_INTERVAL_SECONDS` | | Tần suất dọn dẹp đơn quá hạn | `60` |
| `EXTERNAL_API_RATE_LIMIT` | | Giới hạn req/min cho external API | `120` |

### Frontend (`frontend/.env`)

| Biến | Bắt buộc | Mô tả |
|---|---|---|
| `VITE_API_BASE_URL` | YES | URL backend (vd. `http://localhost:4000`) |

### Docker (`.env` root)

| Biến | Mô tả |
|---|---|
| `DB_PASSWORD` | Mật khẩu cho PostgreSQL container |

## Seed dữ liệu mẫu

| Lệnh | Tác dụng |
|---|---|
| `npm run demo:seed` | Tạo org demo mới (`trevo-demo`) với 2 user, 6 sản phẩm POS, 4 đơn hàng |
| `npm run demo:reset` | Xóa toàn bộ dữ liệu demo |
| `npm run demo:nexis` | **Bổ sung** dữ liệu cho org NEXIS đã có (idempotent): 30 sản phẩm linh kiện điện tử, 10 khách hàng, 50 đơn hàng trải đều 30 ngày gần đây với trạng thái đa dạng |

## Tài liệu API

Trevo expose 3 nhóm API riêng biệt:

| Nhóm | Prefix | Xác thực | Mục đích |
|---|---|---|---|
| **Internal** | `/api/v1/*` | better-auth session + `x-organization-id` | Sử dụng từ frontend Trevo |
| **External** | `/api/external/*` | `x-api-key` header | Tích hợp bên thứ 3 |
| **Public** | `/api/public/*` | Không xác thực (theo slug) | Đặt hàng công khai |

Xem chi tiết endpoint trong `docs/api-reference.md` (sắp ra mắt) hoặc đọc trực tiếp `backend/src/routes/v1.router.ts`.

Ngoài ra, backend có sẵn tài liệu và quan sát hệ thống:

- Swagger UI: `/docs`
- OpenAPI JSON: `/docs/openapi.json`
- Prometheus metrics: `/metrics`

## Tài liệu tham khảo

| File | Nội dung |
|---|---|
| `docs/architecture.md` | Kiến trúc tổng thể, các lớp và luồng dữ liệu |
| `docs/codebase.md` | Cách tổ chức code, naming convention |
| `docs/current-state.md` | Tình trạng tính năng hiện tại |
| `docs/logic-review.md` | Logic nghiệp vụ chi tiết (FSM đơn hàng, stock, payment) |
| `docs/roadmap.md` | Lộ trình phát triển |
| `docs/class-diagram.puml` | Biểu đồ lớp PlantUML (mở bằng VS Code + PlantUML extension) |
| `docs/class-diagram.html` | Biểu đồ lớp Mermaid (mở bằng browser) |

## Khắc phục sự cố thường gặp

### Backend không kết nối được PostgreSQL

```
Error: connect ECONNREFUSED 127.0.0.1:5433
```

→ Kiểm tra container db đang chạy: `docker ps | grep trevo-db`. Nếu chưa chạy:

```bash
docker compose up -d postgres
```

### Migration không chạy

```
Error: relation "user" does not exist
```

→ Chạy migration thủ công:

```bash
npm run db:migrate
```

### CORS bị chặn khi gọi từ frontend

→ Đảm bảo `CORS_ORIGINS` trong `backend/.env` bao gồm origin của frontend (ví dụ `http://localhost:5100`). Restart backend sau khi thay đổi env.

### Frontend báo "Unauthorized" sau khi login

→ Đảm bảo backend và frontend cùng dùng domain `localhost` (không lẫn `127.0.0.1`). better-auth cookie chỉ hợp lệ với một domain.

### Port đang được sử dụng

```
Error: listen EADDRINUSE :::4000
```

→ Đổi `PORT` trong `backend/.env` hoặc dừng tiến trình đang dùng:

```powershell
# Windows
netstat -ano | findstr :4000
taskkill /PID <PID> /F
```

### Reset toàn bộ database

```bash
docker compose down -v
docker compose up -d postgres
npm run db:migrate
npm run demo:seed
```

---

**Tác giả**: Đồ án tốt nghiệp — Phân tích thiết kế và Xây dựng hệ thống Mini ERP đa kênh Trevo ERP


**License**: MIT

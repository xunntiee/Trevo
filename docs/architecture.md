# Kiến trúc Hệ thống - Trevo

## Tổng quan

Trevo sử dụng kiến trúc **Tách biệt Frontend và Backend (Decoupled Architecture)** để đảm bảo tính đơn giản, dễ phát triển và bảo trì cho các lập trình viên Node.js.

```
┌──────────────────────────┐      Giao tiếp API      ┌──────────────────────────┐
│      Frontend (React)    │ <─────────────────────> │      Backend (Node.js)   │
│   (Vite + Tailwind CSS)  │      (REST + WS)        │   (Express/Hono + Drizzle)│
└──────────────────────────┘                         └───────────┬──────────────┘
                                                                 │
                                                                 ▼
                                                     ┌──────────────────────────┐
                                                     │      PostgreSQL DB       │
                                                     │   (Dữ liệu biệt lập)     │
                                                     └──────────────────────────┘
```

## Các lớp thành phần

### 1. Lớp Giao diện (Frontend)

- **Công nghệ:** React.js (Vite), React Router v6.
- **Quản lý trạng thái:** TanStack Query (React Query) để gọi API và cache dữ liệu.
- **Giao diện:** Tailwind CSS kết hợp với thư viện component shadcn/ui.
- **Xác thực:** Better Auth Client side.

### 2. Lớp Máy chủ (Backend)

- **Công nghệ:** Node.js với framework Express.js hoặc Hono.
- **Xử lý logic:** RESTful API endpoints truyền thống.
- **Tương tác DB:** Drizzle ORM (Type-safe SQL).
- **Xác thực:** Better Auth Server side với plugin Multi-tenant.
- **Real-time:** Socket.io Server tích hợp trong Node.js để xử lý tin nhắn và thông báo tức thời.

### 3. Lớp Dữ liệu (Database)

- **Hệ quản trị:** PostgreSQL.
- **Cấu trúc:** Mọi bảng dữ liệu kinh doanh (Sản phẩm, Đơn hàng...) đều có cột `organization_id` để đảm bảo phân tách dữ liệu giữa các cửa hàng.

## Quy trình dữ liệu (Data Flow)

1. **Người dùng** thao tác trên giao diện React.
2. **Frontend** gửi yêu cầu (Request) qua Fetch/Axios tới Backend kèm theo Session Cookie.
3. **Backend Middleware** kiểm tra quyền truy cập (Session) và xác định `organization_id` hiện tại.
4. **Backend Service** thực hiện truy vấn DB qua Drizzle (luôn filter theo `organization_id`).
5. **Backend** trả về kết quả JSON cho Frontend.
6. **Frontend** cập nhật giao diện người dùng.

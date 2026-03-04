# Quy chuẩn Lập trình (Code Standards) - Trevo

## 1. Công nghệ (Tech Stack)

### Runtime & Quản lý Thư viện

- **Runtime:** Node.js (phiên bản LTS).
- **Package Manager:** npm hoặc pnpm.

### Backend

- **Framework:** Express.js hoặc Hono.
- **ORM:** Drizzle ORM.
- **Xác thực:** Better Auth.
- **Validation:** Zod (Dùng để kiểm tra dữ liệu đầu vào API).

### Frontend

- **Framework:** React.js 18+.
- **Build Tool:** Vite.
- **Styling:** Tailwind CSS.
- **UI Components:** shadcn/ui.
- **Routing:** React Router v6.

## 2. Quy tắc Đặt tên

- **File & Thư mục:** Sử dụng `kebab-case` (ví dụ: `auth-middleware.ts`, `product-list.tsx`).
- **Component React:** Sử dụng `PascalCase` (ví dụ: `ProductCard.tsx`).
- **Biến & Hàm:** Sử dụng `camelCase` (ví dụ: `getProductById`, `isLoggedIn`).
- **Hằng số:** Sử dụng `UPPER_SNAKE_CASE` (ví dụ: `MAX_RETRY_COUNT`).

## 3. Cấu trúc Source Code

### Backend (src/)

- `routes/`: Định nghĩa các đường dẫn API.
- `controllers/`: Xử lý logic nghiệp vụ cho từng request.
- `middlewares/`: Các hàm kiểm tra trung gian (Auth, Validation).
- `db/`: Cấu hình database và schema.
- `lib/`: Cấu hình các thư viện bên thứ ba (Better Auth, Mailer).

### Frontend (src/)

- `components/`: Các UI component dùng chung.
- `pages/`: Các trang giao diện chính.
- `hooks/`: Các custom hooks xử lý logic UI.
- `lib/`: Cấu hình API client, utils.

## 4. Giao tiếp API

- Luôn trả về dữ liệu dưới dạng JSON.
- Sử dụng đúng mã trạng thái HTTP (HTTP Status Codes):
  - `200 OK`: Thành công.
  - `201 Created`: Tạo mới thành công.
  - `400 Bad Request`: Dữ liệu đầu vào không hợp lệ.
  - `401 Unauthorized`: Chưa đăng nhập.
  - `403 Forbidden`: Không có quyền truy cập.
  - `500 Internal Server Error`: Lỗi hệ thống.

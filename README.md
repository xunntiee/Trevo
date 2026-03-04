# Trevo - Hệ thống Mini ERP Bán Lẻ

**Trevo** là một giải pháp quản lý bán lẻ, kho hàng và dòng tiền (Mini ERP) được xây dựng theo kiến trúc hiện đại, dành riêng cho các cửa hàng nhỏ và chuỗi bán lẻ tại Việt Nam.

Hệ thống được thiết kế theo mô hình **Đa cửa hàng (Multi-tenancy)**: Mỗi tài khoản người dùng có thể tạo và quản lý nhiều cửa hàng (Workspace/Organization) khác nhau với dữ liệu được cách ly hoàn toàn.

## 🚀 Công Nghệ Cốt Lõi (Tech Stack)

- **Frontend:** React + Vite, \`shadcn/ui\` (Tailwind CSS), React Router v6, TanStack Query.
- **Backend:** Node.js + Express, TypeScript.
- **Xác thực mạng (Auth):** Better Auth (tích hợp chuẩn session và plugin Organization).
- **Database:** PostgreSQL (Docker).
- **ORM:** Drizzle ORM.

---

## 💻 Hướng Dẫn Khởi Chạy (Local Development)

Dự án bao gồm 3 thành phần chính: Cơ sở dữ liệu, Backend (API) và Frontend (UI). Bạn cần mở 3 Terminal riêng biệt để chạy chúng.

### 1. Khởi động Cơ sở dữ liệu (PostgreSQL)

Đảm bảo bạn đã cài đặt Docker trên máy tính. Trong thư mục gốc của dự án (\`D:\\Trevo\`), chạy lệnh sau để bật Database:
\`\`\`bash
docker-compose up -d
\`\`\`
_(Database sẽ chạy ngầm ở cổng \`5433\` với username: \`postgres\`, password: \`postgres\`)_

### 2. Khởi chạy Backend (Server)

Chạy Terminal thứ 2, di chuyển vào thư mục \`backend\`:
\`\`\`bash
cd backend
npm run dev
\`\`\`
_(Backend sẽ khởi động và lắng nghe API ở \`http://localhost:4000\`)_

### 3. Khởi chạy Frontend (Giao diện)

Chạy Terminal thứ 3, di chuyển vào thư mục \`frontend\`:
\`\`\`bash
cd frontend
npm run dev
\`\`\`
_(Giao diện ứng dụng sẽ hiện ra ở \`http://localhost:5173\`)_

---

## 🗄️ Drizzle Studio (Trình Quản Lý Database)

**Drizzle Studio** là một công cụ cực kỳ xịn (giống như phpMyAdmin hay DBeaver nhưng có giao diện đẹp hơn và nhẹ hơn) chạy ngay trên trình duyệt để bạn thoải mái xem, thêm, sửa, xóa dữ liệu trong PostgreSQL một cách trực quan.

**Cách mở Drizzle Studio:**

1. Mở hệ thống Terminal mới.
2. Trỏ vào thư mục \`backend\`:
   \`\`\`bash
   cd backend
   \`\`\`
3. Chạy lệnh:
   \`\`\`bash
   npx drizzle-kit studio
   \`\`\`
4. Khi terminal báo thành công, hãy mở link \`https://local.drizzle.studio\` trên trình duyệt của bạn (hoặc truy cập \`http://localhost:4983\`).

Tại giao diện Drizzle Studio, bạn có thể dễ dàng kiểm tra danh sách `user`, `organization` (Cửa hàng) và `session` để xem Dữ liệu hệ thống đang được lưu trữ chính xác như thế nào!

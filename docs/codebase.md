# Cấu trúc Thư mục Dự án - Trevo

Dự án Trevo được tổ chức theo mô hình tách biệt rõ ràng giữa Backend và Frontend để dễ dàng quản lý và triển khai độc lập.

```text
trevo/
├── backend/                  # Mã nguồn phía Máy chủ (Node.js)
│   ├── src/
│   │   ├── routes/           # Định nghĩa Endpoint (vd: product.route.ts)
│   │   ├── controllers/      # Logic nghiệp vụ (vd: product.controller.ts)
│   │   ├── middlewares/      # Auth & Validation (vd: auth.middleware.ts)
│   │   ├── sockets/          # Xử lý Real-time (Socket.io handlers)
│   │   ├── db/               # Database & Drizzle (schema.ts, index.ts)
│   │   ├── lib/              # Config (auth.ts, constants.ts)
│   │   └── index.ts          # File chạy chính của server
│   ├── package.json
│   └── .env                  # Biến môi trường Backend
│
└── frontend/                 # Mã nguồn phía Giao diện (React + Vite)
    ├── src/
    │   ├── components/       # UI Components (Button, Table, Form...)
    │   ├── pages/            # Các trang (Dashboard.tsx, Login.tsx...)
    │   ├── hooks/            # Logic UI (useProducts.ts, useAuth.ts)
    │   ├── lib/              # API Client (axios.ts), Utils
    │   ├── App.tsx           # File cấu hình Routing chính
    │   └── main.tsx          # Điểm khởi đầu của ứng dụng React
    ├── index.html
    ├── tailwind.config.ts    # Cấu hình giao diện
    └── package.json
```

## Chi tiết các thành phần chính

### Backend

- **db/schema.ts**: Nơi tập hợp tất cả các bảng dữ liệu của hệ thống.
- **lib/auth.ts**: Cấu hình chiến lược đăng nhập và phân quyền cửa hàng (Better Auth).
- **routes/**: Nơi bạn sẽ bắt đầu khi muốn thêm một chức năng mới (vd: Quản lý Đơn hàng).

### Frontend

- **pages/**: Quản lý các màn hình người dùng nhìn thấy. Mỗi trang thường tương ứng với một Route.
- **lib/axios.ts**: Thiết lập Base URL và đính kèm Cookie tự động khi gọi về Backend.
- **components/ui/**: Chứa các thành phần giao diện từ shadcn/ui để giữ tính nhất quán.

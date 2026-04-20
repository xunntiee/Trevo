# Sơ đồ Mã nguồn (Codebase Map) - Trevo

## 1. Hiện trạng Codebase (Tháng 04/2026)

```text
Trevo/
  backend/
    src/
      controllers/auth.controller.ts
      db/{index.ts,schema.ts}
      lib/auth.ts
      index.ts
  frontend/
    src/
      pages/{Login,Register,Onboarding,Dashboard}.tsx
      layouts/DashboardLayout.tsx
      components/ui/*
  docs/
    architecture.md
    code-standard.md
    codebase.md
    project-pdr.md
    roadmap.md
```

Nhận xét nhanh:

- Đã có nền tảng xác thực (auth) và tổ chức (organization)
- Chưa có các module nghiệp vụ (sản phẩm/kho/đơn hàng/dòng tiền)
- Giao diện Dashboard hiện tại mới chỉ là các thành phần giữ chỗ (placeholder)

## 2. Cấu trúc mục tiêu cần đạt

```text
Trevo/
  backend/
    src/
      modules/
        auth/
        org/
        product/
        stock/
        customer/
        order/
        cashflow/
        dashboard/
        public-order/
        external-api/
      middlewares/
      db/
      lib/
      index.ts
  frontend/
    src/
      app/
      pages/
        dashboard/
          products/
          stock/
          customers/
          orders/
          cashflow/
      pages/public-order/
      components/
      hooks/
      lib/
```

## 3. Danh sách công việc theo module (Module backlog) theo mức độ ưu tiên

P0 (Bắt buộc để bảo vệ luận văn):

- Sản phẩm + Danh mục (Product + Category)
- Giao dịch kho (Stock Transaction)
- Khách hàng (Quản lý CRM cơ bản)
- Đơn hàng + Chi tiết đơn hàng + Quy trình trạng thái (Order workflow)
- Thu nhập/Chi phí (Income/Expense) + Tự động đồng bộ
- Phân quyền RBAC (Chủ sở hữu/Thành viên + Quyền sở hữu/Tất cả)

P1 (Điểm nhấn để tăng tính cạnh tranh/điểm số):

- Trang đơn hàng công khai (Public Order) theo `orgSlug`
- Mã API cho bên thứ ba (External API key)
- Dashboard KPI + Biểu đồ xu hướng

P2 (Chỉ thực hiện nếu còn thời gian):

- Hệ thống khách hàng thân thiết (Loyalty)
- Kiểm soát phiên bán hàng (POS session)
- Tự động cảnh báo điểm đặt hàng lại (Reorder point automation)

## 4. Các lệnh phát triển (Dev commands) hiện có

Tại thư mục gốc `Trevo/`:

- `npm run dev` : Chạy cả backend và frontend song song
- `npm run dev:backend`: Chỉ chạy backend
- `npm run dev:frontend`: Chỉ chạy frontend
- `npm run db:generate`: Tạo các tệp migration từ schema
- `npm run db:push`: Đồng bộ schema trực tiếp với DB
- `npm run db:studio`: Giao diện trực quan để quản lý dữ liệu DB

## 5. Nguyên tắc cập nhật Codebase

- Khi thêm module mới, phải bổ sung đồng bộ: route + controller + service + validator + tài liệu hướng dẫn
- Mỗi bảng nghiệp vụ mới phải đi kèm với tệp migration và kịch bản dữ liệu mẫu (seed scenario)
- Mỗi điểm cuối (endpoint) mới phải có bản đồ phân quyền và kiểm tra `organization_id`

## 6. Định nghĩa "Hoàn thành" (Definition of Done) cho một module

1. Có Schema + Migration (Cấu trúc DB)
2. Có API CRUD + Kiểm chứng dữ liệu (Validation)
3. Có Kiểm tra quyền hạn (RBAC check)
4. Có Giao diện danh sách/tạo/sửa (tối thiểu)
5. Có các bài kiểm thử tích hợp với dữ liệu demo
6. Có cập nhật tài liệu hướng dẫn liên quan tới module đó


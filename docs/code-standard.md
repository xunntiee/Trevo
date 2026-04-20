# Quy chuẩn Mã nguồn (Code Standards) - Trevo

## 1. Công nghệ chuẩn (Stack) cho Trevo

- Backend: Node.js LTS + TypeScript + Express
- ORM: Drizzle ORM + PostgreSQL
- Xác thực (Auth): Better Auth (sử dụng organization plugin)
- Kiểm chứng (Validation): Zod
- Frontend: React + Vite + React Router + TanStack Query
- Giao diện (UI): Tailwind CSS + shadcn/ui

Không duy trì hai framework backend song song. Trevo chốt sử dụng Express để giảm độ phức tạp.

## 2. Quy tắc đặt tên

- Tệp tin/thư mục: `kebab-case` (ví dụ: `order-service.ts`)
- Component React: `PascalCase` (ví dụ: `OrderList.tsx`)
- Biến/Hàm: `camelCase` (ví dụ: `createOrder`)
- Hằng số: `UPPER_SNAKE_CASE` (ví dụ: `MAX_RETRY_COUNT`)
- Tên bảng SQL: `snake_case` số nhiều (`orders`, `order_items`)
- Khóa ngoại: `*_id` (`organization_id`, `customer_id`)

## 3. Cấu trúc Backend bắt buộc

```text
backend/src/
  modules/
    product/
      product.route.ts
      product.controller.ts
      product.service.ts
      product.repo.ts
      product.validator.ts
  middlewares/
  db/
  lib/
  index.ts
```

Quy định vai trò:

- `route`: Khai báo các điểm cuối (endpoint) API
- `controller`: Phân tích yêu cầu (request) và đóng gói phản hồi (response)
- `service`: Xử lý nghiệp vụ chính và quản lý giao dịch (transaction)
- `repo`: Thực hiện các truy vấn cơ sở dữ liệu (DB)
- `validator`: Định nghĩa lược đồ kiểm chứng với Zod

Không để logic nghiệp vụ lớn trong lớp route hoặc controller.

## 4. Quy ước API

- Kiểu nội dung (Content type): JSON
- Tiền tố phiên bản: `/api/v1/...`
- Định dạng lỗi thống nhất:

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Không đủ quyền truy cập",
    "requestId": "..."
  }
}
```

- Các mã trạng thái HTTP:
  - `200` Thành công (OK)
  - `201` Đã tạo (Created)
  - `400` Lỗi kiểm chứng (Validation Error)
  - `401` Chưa xác thực (Unauthorized)
  - `403` Bị từ chối (Forbidden)
  - `404` Không tìm thấy (Not found)
  - `409` Xung đột dữ liệu (Conflict)
  - `500` Lỗi hệ thống (Internal error)

## 5. Quy tắc dữ liệu và giao dịch (Data & Transaction)

- Tất cả các truy vấn nghiệp vụ phải được lọc theo `organization_id`
- Số lượng tồn kho chỉ được tính toán từ bảng `stock_transactions` (không cập nhật trực tiếp số tồn)
- Việc chuyển trạng thái đơn hàng phải được kiểm tra tính hợp lệ của bước chuyển (transition)
- Các tác động phụ (side-effect) liên quan đến đơn hàng/kho/dòng tiền phải chạy trong cùng một giao dịch DB (transaction)
- Các luồng đồng bộ dữ liệu phải đảm bảo tính nhất quán (idempotent - khi thực hiện lại không tạo bản ghi trùng lặp)

## 6. Phân quyền RBAC và Quyền sở hữu (Ownership)

Trevo sử dụng hai vai trò (role) mặc định:

- `owner` (Chủ sở hữu): Có đầy đủ quyền hạn trên tất cả các module
- `member` (Thành viên): Quyền hạn bị giới hạn, ưu tiên các quyền `view:own/update:own` (chỉ xem/sửa dữ liệu chính mình)

Phân quyền chi tiết theo tài nguyên và hành động, ví dụ:

- `order:view:all` (Xem tất cả đơn hàng), `order:view:own` (Chỉ xem đơn hàng của mình)
- `customer:update:all`, `customer:update:own`

## 7. Ghi nhật ký và Giám sát (Logging & Observability)

- Mỗi yêu cầu API được gán một `requestId` duy nhất
- Ghi nhật ký tối thiểu các thông tin: phương thức, đường dẫn, trạng thái, độ trễ, orgId, userId
- Ghi nhật ký lỗi kèm theo vết ngăn xếp hệ thống (stack trace) ở phía máy chủ, phản hồi API không được trả về thông tin này

## 8. Kiểm thử tối thiểu (Testing minimum)

- Kiểm thử đơn vị (Unit test) cho các service có logic nghiệp vụ phức tạp (chuyển trạng thái đơn hàng, tác động kho)
- Kiểm thử tích hợp (Integration test) cho hai luồng nghiệp vụ chính:
  - Tạo đơn -> Giao hàng -> Đã thanh toán -> Kiểm tra kho + Khoản thu
  - Nhập kho thủ công -> Đồng bộ khoản chi
- Dữ liệu mẫu (Seed data) cho bản demo phải đảm bảo tính tái lập

## 9. Quản trị mã nguồn và Tài liệu (Git & Docs)

- Sử dụng thông điệp commit theo quy chuẩn (Conventional commit) để theo dõi tiến độ (`feat:`, `fix:`, `docs:`)
- Danh sách kiểm tra khi yêu cầu merge (PR check-list):
  - Migration DB đã được cập nhật
  - Validator đã được cập nhật
  - Các bài kiểm thử đã vượt qua
  - Các tài liệu liên quan đã được cập nhật bản mới nhất


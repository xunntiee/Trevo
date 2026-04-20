# Kiến trúc Hệ thống Trevo (Thesis Baseline)

## 1. Mục tiêu kiến trúc
Trevo được định hướng là phiên bản tinh gọn của Ritel, giữ lại các module tạo ra giá trị nghiệp vụ rõ ràng nhất cho cửa hàng bán lẻ:

- Sản phẩm + Giao dịch tồn kho (Product + Stock transaction)
- Khách hàng + Vòng đời đơn hàng (Customer + Order lifecycle)
- Dòng tiền (Thu chi - Income/Expense)
- Dashboard tổng hợp
- Đơn hàng công khai theo `orgSlug` (Public Order)
- API key cho bên thứ ba (External API key)

Kiến trúc ưu tiên tính đơn giản, dễ bảo vệ luận văn, dễ demo ổn định và dễ mở rộng sau này.

## 2. Hiện trạng Trevo (tháng 04/2026)
Trevo đang ở mức nền tảng:

- Backend mới chỉ có route xác thực (`/api/auth/*`) và kiểm tra trạng thái (`/ping`)
- DB schema mới có auth + organization + member + invitation
- Giao diện Dashboard mới là UI giữ chỗ (placeholder), chưa có luồng nghiệp vụ

## 3. Đối chiếu từ Ritel để chọn thiết kế
Các điểm đã được áp dụng từ Ritel vào kiến trúc Trevo:

- RBAC có `owner/member` và quyền theo phạm vi `view:all` / `view:own`
- Tồn kho theo mô hình nhật ký giao dịch bất biến (`in/out/adjustment`)
- Tác động nghiệp vụ (Side-effect) theo trạng thái đơn hàng:
  - chuyển sang `shipping` => tạo phiếu xuất kho (stock out)
  - `cancelled/returned` từ shipping => tạo phiếu nhập kho (stock in)
  - trạng thái thanh toán sang `paid` => tạo khoản thu (income) nếu chưa tồn tại
- Có endpoint đồng bộ để phục hồi, đảm bảo tính nhất quán (idempotent):
  - đơn hàng đã thanh toán -> tạo khoản thu
  - nhập kho thủ công -> tạo khoản chi
- Trang đơn hàng công khai (Public order page) không cần đăng nhập, tự động cập nhật trạng thái thanh toán
- API key ngoại vi có băm khóa (hash key), thu hồi (revoke), giới hạn tần suất (rate limit), bảo vệ theo IP/Origin

## 4. Kiến trúc tổng thể (Target)

```text
Frontend (React + Vite + TanStack Query)
  -> REST/JSON API
Backend (Express + Better Auth + RBAC + Domain Services)
  -> Drizzle ORM
PostgreSQL
```

### 4.1 Lớp Frontend
- Ứng dụng Dashboard cho người dùng nội bộ
- Ứng dụng Đơn hàng công khai theo route `/:orgSlug/order`
- Quản lý bộ nhớ đệm (Query cache) với TanStack Query
- Phân quyền UI dựa trên bản đồ quyền hạn (permission map)

### 4.2 Lớp Backend
- API theo module: auth, org, product, stock, customer, order, cashflow, dashboard, public, external
- Tách 5 lớp: `routes -> controllers -> services -> repositories -> db`
- Middleware bắt buộc:
  - Phiên làm việc (auth session)
  - Ngữ cảnh tổ chức (organization context)
  - Kiểm soát quyền hạn (permission guard)
  - Kiểm chứng dữ liệu đầu vào (Zod)
  - Xử lý lỗi + Ghi nhật ký yêu cầu (request id logger)

### 4.3 Lớp Dữ liệu
- Đa khách thuê (Multi-tenant): tất cả bảng nghiệp vụ phải có `organization_id`
- Xóa mềm (Soft delete) cho các bảng cần kiểm tra lỗi (`deleted_at`)
- Kiểm soát nhật ký giao dịch thay vì cập nhật trực tiếp số tồn

## 5. Mô hình miền cốt lõi (Domain model)
Các bảng bắt buộc của MVP:

- `categories` (Danh mục)
- `products` (Sản phẩm)
- `stock_transactions` (Giao dịch kho)
- `customers` (Khách hàng)
- `orders` (Đơn hàng)
- `order_items` (Chi tiết đơn hàng)
- `incomes` (Khoản thu)
- `expenses` (Khoản chi)
- `api_keys` (Mã API)

Nguyên tắc:

- Không lưu `current_stock` (tốn kho hiện tại) trực tiếp trong bảng `products`
- Số tồn được tính bằng `SUM(stock_transactions.quantity)`
- Đơn hàng lưu bản chụp (snapshot) của mặt hàng (`product_name`, `unit_price`) để bảo toàn lịch sử

## 6. Quy tắc nghiệp vụ quan trọng

1. Quy trình đơn hàng (Order workflow)
- `draft -> confirmed -> shipping -> completed|cancelled|returned`
- Chỉ cho phép các bước chuyển đổi trạng thái hợp lệ

2. Tác động kho (Stock side-effect)
- `shipping` từ `pending` => tạo giao dịch xuất (`out`)
- `cancelled/returned` từ `shipping` => tạo giao dịch nhập (`in`)

3. Tác động dòng tiền (Cashflow side-effect)
- `payment_status` đổi sang `paid` => tự động tạo khoản thu (đảm bảo không trùng lặp)
- Nhập kho thủ công => tự động tạo khoản chi (đảm bảo không trùng lặp)

4. Quyền sở hữu (Ownership permission)
- `:all` được xem/sửa toàn bộ dữ liệu trong tổ chức
- `:own` chỉ thao tác trên bản ghi do mình tạo hoặc được phân công

## 7. Bảo mật và vận hành

- API key lưu dưới dạng băm (hash), khóa gốc (raw key) chỉ hiển thị 1 lần duy nhất khi tạo
- Giới hạn tần suất (Rate limit) theo ID của API key
- Tùy chọn danh sách trắng (whitelist) theo IP và Origin
- Các trường kiểm tra (Audit fields) bắt buộc: `created_by`, `created_at`, `updated_at`

## 8. Thứ tự xây dựng theo lộ trình chính

1. Schema + migration (Cấu trúc DB)
2. Công cụ giao dịch (Đồng bộ kho + đơn hàng + thu chi)
3. Phân quyền RBAC/Quyền sở hữu
4. Các module giao diện CRUD cốt lõi
5. Dashboard (Báo cáo tổng quan)
6. Đơn hàng công khai (Public order)
7. API key bên thứ ba

Nếu bị trễ tiến độ, ưu tiên cắt bỏ: API ngoại vi hoặc một phần các báo cáo dashboard phức tạp.


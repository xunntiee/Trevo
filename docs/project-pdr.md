# Tài liệu Yêu cầu Dự án (PDR) - Trevo

## Tổng quan Dự án

**Trevo** là một hệ thống quản trị tài nguyên doanh nghiệp (ERP) tinh gọn, tập trung vào thị trường bán lẻ tại Việt Nam. Mục tiêu của Trevo là cung cấp các công cụ quản lý bán hàng, kho, khách hàng và dòng tiền một cách đơn giản, hiệu quả trên nền tảng web hiện đại.

## Mục tiêu Kinh doanh

1. **Đơn giản hóa vận hành:** Giảm thiểu các thao tác thủ công trong quản lý cửa hàng.
2. **Hỗ trợ Đa chi nhánh (Multi-tenancy):** Cho phép một tài khoản quản lý nhiều cửa hàng/tổ chức với dữ liệu biệt lập hoàn toàn.
3. **Tối ưu thị trường Việt Nam:** Giao diện Tiếng Việt, hỗ trợ tiền tệ VND, và tích hợp thanh toán qua VietQR (SePay).
4. **Hiệu suất cao:** Kiến trúc Node.js tinh gọn giúp hệ thống chạy nhanh và dễ bảo trì.

## Các tính năng cốt lõi

### 1. Quản lý Khách hàng (CRM)

- Lưu trữ thông tin khách hàng: Tên, số điện thoại, email, địa chỉ.
- Theo dõi lịch sử mua hàng của từng khách hàng.
- Phân loại khách hàng: Khách lẻ, đại lý, khách vãng lai.

### 2. Quản lý Sản phẩm & Kho

- Quản lý danh mục sản phẩm (CRUD).
- Theo dõi tồn kho theo thời gian thực.
- Nhật ký giao dịch kho (Nhập/Xuất/Điều chỉnh).
- Hỗ trợ giá bán linh hoạt (giá lẻ, giá sỉ).

### 3. Quản lý Đơn hàng

- Tạo đơn hàng nội bộ cho nhân viên bán hàng.
- Quy trình trạng thái đơn: Chờ xử lý -> Hoàn thành / Đã hủy.
- Hỗ trợ các phương thức thanh toán: Tiền mặt, Chuyển khoản (VietQR).
- Tự động trừ kho khi đơn hàng hoàn thành.

### 4. Quản lý Dòng tiền (Cash Flow)

- Theo dõi Thu (từ đơn hàng) và Chi (nhập hàng, chi phí vận hành).
- Dashboard báo cáo doanh thu, lợi nhuận theo ngày/tuần/tháng.

### 5. Quản lý Tổ chức & Thành viên

- Tạo và quản lý nhiều cửa hàng (Organizations).
- Mời thành viên tham gia cửa hàng.
- Phân quyền cơ bản (Chủ sở hữu, Nhân viên).

### 6. Chat Real-time (Tính năng nâng cao)

- Chat nội bộ giữa các thành viên trong cùng cửa hàng.
- Chat hỗ trợ khách hàng (nếu có trang đặt hàng công khai).
- Thông báo thời gian thực khi có đơn hàng mới hoặc tin nhắn mới.

### 7. API cho bên thứ ba (External API)

- Cung cấp các Endpoint RESTful (VD: `/api/external/orders`) để hệ thống khác tích hợp.
- Xác thực bằng **API Key** (mỗi cửa hàng có thể tạo API Key riêng).
- Cho phép tạo đơn hàng, lấy danh sách sản phẩm từ các bên như Nexis hoặc Website bán hàng riêng.

## Công nghệ sử dụng

- **Backend:** Node.js (Express hoặc Hono).
- **Frontend:** React.js + Vite.
- **Database:** PostgreSQL + Drizzle ORM.
- **Auth:** Better Auth (Plugin Organization).
- **Real-time:** Socket.io hoặc WebSockets.
- **UI:** Tailwind CSS + shadcn/ui.

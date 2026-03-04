# Lộ trình Phát triển Dự án Trevo (Roadmap 10 Tuần)

Lộ trình này giúp bạn đi từ con số 0 đến một hệ thống SaaS hoàn chỉnh, tinh gọn và thực tế nhất.

---

## Giai đoạn 1: Nền tảng & Xác thực (Tuần 1 - 2)

**Mục tiêu:** Thiết lập cấu trúc dự án và hệ thống đăng nhập đa cửa hàng (Multi-tenant).

### Tuần 1: Khởi nguồn & Infrastructure

- **Công việc:**
  - Khởi tạo thư mục dự án `backend` và `frontend`.
  - Thiết lập Docker chạy PostgreSQL.
  - Cấu hình Drizzle ORM và Schema cơ bản (User, Organization).
  - Cài đặt Express.js/Hono cho Backend và Vite/React cho Frontend.
- **Kiến thức cần có:** Cơ bản về Node.js, Docker, SQL, TypeScript.

### Tuần 2: Better Auth & Multi-tenancy

- **Công việc:**
  - Tích hợp Better Auth vào Backend.
  - Cấu hình plugin Organization (Tạo cửa hàng, Mời thành viên).
  - Viết API đăng nhập/đăng ký ở Backend.
  - Xây dựng trang Login và Register ở Frontend.
- **Kiến thức cần có:** Cách hoạt động của Cookie/Session, kiến trúc Middleware.

---

## Giai đoạn 2: Quản lý Sản phẩm & Kho (Tuần 3 - 4)

**Mục tiêu:** Xây dựng tính năng quản lý danh mục hàng hóa.

### Tuần 3: Danh mục & Sản phẩm

- **Công việc:**
  - Thiết lập Schema cho Product và Category.
  - Viết API CRUD cho Sản phẩm (luôn filter theo `organization_id`).
  - Xây dựng giao diện bảng danh sách sản phẩm (Sử dụng Table của shadcn/ui).
- **Kiến thức cần có:** CRUD cơ bản, UI Table, React state.

### Tuần 4: Quản lý Kho cơ bản

- **Công việc:**
  - Thiết lập Schema Stock Transactions (Nhật ký nhập/xuất).
  - Viết logic tự động tính toán tồn kho từ nhật ký.
  - Trang chi tiết sản phẩm và lịch sử kho.
- **Kiến thức cần có:** Logic truy vấn SQL nâng cao (Aggregate).

---

## Giai đoạn 3: Bán hàng & Đơn hàng (Tuần 5 - 7)

**Mục tiêu:** Hoàn thiện luồng nghiệp vụ cốt lõi nhất.

### Tuần 5: Tạo đơn hàng & Giỏ hàng

- **Công việc:**
  - Thiết lập Schema Order và OrderItem.
  - Xây dựng giao diện chọn sản phẩm và tạo đơn hàng.
  - Xử lý logic tính tổng tiền, giảm giá.
- **Kiến thức cần có:** Quản lý state phức tạp trong React (Form/Context).

### Tuần 6: Thanh toán & VietQR

- **Công việc:**
  - Tích hợp thư viện SePay tạo mã VietQR theo từng đơn hàng.
  - Xây dựng cơ chế kiểm tra trạng thái thanh toán (Polling hoặc Webhook).
- **Kiến thức cần có:** Giao tiếp API bên thứ ba, xử lý Webhook.

### Tuần 7: Quản lý Trạng thái & In hóa đơn

- **Công việc:**
  - Quy trình chuyển đổi trạng thái đơn (Pending -> Paid -> Completed).
  - Viết logic tự động trừ kho khi hoàn thành đơn.
  - Chức năng in hóa đơn (PDF hoặc Print view).
- **Kiến thức cần có:** Thư viện in ấn/PDF, Side effect trong Backend.

---

## Giai đoạn 4: Tài chính & Dashboard (Tuần 8 - 9)

**Mục tiêu:** Cung cấp cái nhìn tổng quan về tình hình kinh doanh.

### Tuần 8: Quản lý Thu - Chi (Cash Flow)

- **Công việc:**
  - Thiết lập Schema Expense (Chi phí).
  - Tự động tạo bản ghi Thu nhập từ các đơn hàng thành công.
  - Trang quản lý các khoản chi phí vận hành.
- **Kiến thức cần có:** Tư duy kế toán cơ bản, liên kết bảng dữ liệu.

### Tuần 9: Dashboard & Biểu đồ

- **Công việc:**
  - Viết API tổng hợp số liệu (Doanh thu, Lợi nhuận, Đơn hàng) theo thời gian.
  - Sử dụng Recharts hiển thị biểu đồ tăng trưởng trên Dashboard.
  - Hệ thống lọc dữ liệu theo Ngày/Tuần/Tháng.
- **Kiến thức cần có:** Thư viện biểu đồ (Recharts/Chart.js).

---

## Giai đoạn 5: Chat Real-time & Triển khai (Tuần 10)

**Mục tiêu:** Thêm tính năng tương tác tức thời và đưa sản phẩm lên mạng.

### Tuần 10: Socket.io, External API & Deploy

- **Công việc:**
  - Thiết lập Socket.io trên Backend cho Chat & Notification.
  - Xây dựng **External API Route** (xác thực qua API Key) để các hệ thống khác gọi vào.
  - Setup Docker Compose cho môi trường Production.
  - Triển khai lên VPS/Cloud (Vercel, DigitalOcean, hoặc Render).
- **Kiến thức cần có:** WebSocket, API Key Authentication, DevOps cơ bản.

# Tóm tắt Use Case Trevo

## Các tác nhân (Actors)

### Chủ sở hữu (Owner)
Người quản lý tổ chức, có toàn quyền truy cập hệ thống.

Các use case chính:
- Đăng ký tài khoản và đăng nhập
- Quản lý không gian làm việc (tạo tổ chức, chọn tổ chức hoạt động)
- Quản lý thành viên (mời, phân quyền)
- Xem bảng tổng quan (Dashboard)
- Quản lý danh mục và sản phẩm
- Quản lý kho hàng
- Quản lý khách hàng
- Quản lý đơn hàng nội bộ
- Quản lý dòng tiền
- Quản lý API key
- Cập nhật cài đặt hệ thống / tài khoản

### Nhân viên (Member)
Người dùng nội bộ với quyền truy cập bị giới hạn theo vai trò công việc.

Các use case chính:
- Đăng nhập
- Xem bảng tổng quan
- Quản lý khách hàng được phân công
- Quản lý đơn hàng được phân công
- Tạo đơn hàng POS
- Cập nhật trạng thái đơn hàng theo quyền
- Xem danh mục, kho hàng, dòng tiền (chỉ đọc hoặc hạn chế)

### Khách hàng (Customer)
Người dùng không cần đăng nhập, truy cập qua trang đặt hàng công khai.

Các use case chính:
- Mở trang đặt hàng theo slug cửa hàng
- Xem và chọn sản phẩm
- Tạo đơn hàng (khách vãng lai)
- Khởi tạo thanh toán
- Theo dõi trạng thái đơn hàng / thanh toán

### Hệ thống ngoài (External System)
Ứng dụng bên thứ ba tích hợp qua API key.

Các use case chính:
- Xác thực bằng API key
- Xem danh sách sản phẩm qua API
- Tạo đơn hàng qua API

---

## Các use case chính theo module

### 1. Xác thực & Không gian làm việc
- Đăng ký tài khoản / Đăng nhập
- Tạo không gian làm việc
- Chọn tổ chức hoạt động
- Quản lý thành viên: mời, phân quyền (bộ phận, vai trò công việc)

### 2. Quản lý danh mục & sản phẩm
- Thêm / Sửa / Xóa danh mục
- Thêm / Sửa / Xóa sản phẩm
- Tìm kiếm / lọc sản phẩm
- Xem danh sách và chi tiết sản phẩm

### 3. Quản lý kho hàng
- Nhập kho (stock-in)
- Xuất kho (stock-out)
- Điều chỉnh tồn kho
- Xem tồn kho theo sản phẩm
- Xem lịch sử giao dịch kho

### 4. Quản lý khách hàng
- Thêm / Cập nhật / Xóa khách hàng
- Tìm kiếm / lọc khách hàng
- Xem chi tiết khách hàng và đơn hàng gần đây

### 5. Quản lý đơn hàng nội bộ
- Xem và lọc đơn hàng
- Tạo đơn hàng POS (chọn sản phẩm, khách hàng, phân công nhân viên, thông tin giao hàng)
- Xem chi tiết đơn hàng
- Cập nhật trạng thái đơn hàng (giao hàng, đã thanh toán, hủy, trả hàng)
- In hóa đơn

### 6. Đặt hàng công khai
- Mở trang đặt hàng theo slug cửa hàng
- Xem và chọn sản phẩm
- Nhập thông tin nhận hàng và tạo đơn
- Khởi tạo thanh toán (demo)
- Theo dõi trạng thái đơn / thanh toán

### 7. Tích hợp API ngoài
- Quản lý API key (tạo, xem, cập nhật, thu hồi)
- Xác thực bằng API key
- Xem danh sách sản phẩm qua API
- Tạo đơn hàng qua API

### 8. Dòng tiền
- Xem tổng hợp thu/chi/lợi nhuận
- Xem danh sách thu nhập và chi phí
- Đồng bộ đơn đã thanh toán vào thu nhập
- Đồng bộ nhập kho vào chi phí

### 9. Bảng tổng quan (Dashboard)
- Xem KPI thu/chi/lợi nhuận
- Xem xu hướng doanh thu
- Xem sản phẩm bán chạy
- Xem khách hàng tiêu biểu
- Lọc theo khoảng thời gian

---

## Hướng dẫn quan hệ include / extend

Dùng `include` khi bước đó **bắt buộc** để hoàn thành use case chính.

Ví dụ:
- `Tạo đơn hàng POS` include `Chọn sản phẩm`
- `Tạo đơn hàng POS` include `Chọn khách hàng / khách vãng lai`
- `Xem danh sách sản phẩm qua API` include `Xác thực bằng API key`

Dùng `extend` chỉ cho hành vi **tùy chọn hoặc có điều kiện**.

Ví dụ:
- `In hóa đơn` extend `Xem chi tiết đơn hàng`
- `Thu hồi API key` extend `Quản lý API key`
- `Khởi tạo thanh toán` extend `Tạo đơn hàng`
- `Theo dõi trạng thái đơn / thanh toán` extend `Đặt hàng công khai`

Không mô hình hóa CRUD đơn giản bằng `extend` chỉ vì chúng rẽ nhánh từ use case quản lý. Ưu tiên kết nối actor trực tiếp với từng thao tác cụ thể, hoặc dùng `include` từ use case cấp cao khi mọi thao tác đều bắt buộc.

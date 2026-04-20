# Lộ trình Triển khai Trevo (12 tuần - Sẵn sàng cho Luận văn)

## 1. Lộ trình triển khai chính
Cần tuân thủ đúng thứ tự này để tránh việc làm giao diện (UI) quá sớm khi các chức năng cốt lõi chưa ổn định:

1. Chốt phạm vi MVP (Minimum Viable Product)
2. Hoàn thiện cấu trúc cơ sở dữ liệu (Schema + Migration)
3. Xây dựng công cụ xử lý giao dịch (Đồng bộ kho + đơn hàng + thu chi)
4. Thiết lập hệ thống phân quyền (RBAC/Ownership)
5. Mở rộng các tính năng: Dashboard, đơn hàng công khai, API ngoại vi

## 2. Kế hoạch chi tiết theo tuần

## Giai đoạn 0 - Định hình Phạm vi & Kiến trúc (Tuần 1)

Mục tiêu:
- Chốt danh sách các tính năng nằm trong/ngoài phạm vi
- Chốt sơ đồ quan hệ thực thể (ERD) phiên bản 1 và quy trình trạng thái
- Chốt quy chuẩn lập trình và quy ước thiết kế API

Sản phẩm bàn giao:
- Tài liệu `docs/mvp-scope.md`
- Bản vẽ ERD v1
- Danh sách các điểm cuối (endpoint) API ưu tiên

Tiêu chí hoàn thành:
- Phạm vi dự án được chốt cứng, không mở rộng tùy ý
- Cả đội thống nhất về Định nghĩa Hoàn thành (DOD)

## Giai đoạn 1 - Gia cố Nền tảng (Tuần 2)

Mục tiêu:
- Chuẩn hóa cấu trúc khung của Backend
- Hoàn tất các phần mềm trung gian (middleware) nền tảng

Sản phẩm bàn giao:
- Cấu trúc module theo lớp: `routes/controllers/services/validators`
- Cơ chế kiểm chứng biến môi trường (env validation)
- Bộ xử lý lỗi (error handler) + Ghi nhật ký yêu cầu (request logger)
- Kịch bản tạo dữ liệu mẫu (seed script) cho tổ chức demo

Tiêu chí hoàn thành:
- Ứng dụng khởi động ổn định
- Các lệnh Migration và Seed dữ liệu có thể chạy lại nhiều lần mà không lỗi

## Giai đoạn 2 - Định danh + Đa khách thuê + Phân quyền (Tuần 3)

Mục tiêu:
- Hoàn thiện luồng xác thực và quản lý tổ chức
- Áp dụng cơ chế kiểm soát quyền truy cập (permission guard)

Sản phẩm bàn giao:
- Vai trò mặc định: `owner/member`
- Bản đồ phân quyền cho các module: sản phẩm, kho, khách hàng, đơn hàng, thu chi, báo cáo, cài đặt
- Quy tắc `view:own/view:all` (xem cá nhân/xem tất cả) cho khách hàng và đơn hàng

Tiêu chí hoàn thành:
- Các yêu cầu truy cập sai quyền bị chặn ngay lập tức với mã lỗi 401/403

## Giai đoạn 3 - Sản phẩm & Kho cốt lõi (Tuần 4-5)

Mục tiêu:
- Hoàn thiện module quản lý sản phẩm và tồn kho

Sản phẩm bàn giao:
- Chức năng CRUD cho danh mục và sản phẩm
- API giao dịch kho: `in/out/adjustment`
- API tính toán số lượng tồn thực tế (tổng hợp từ giao dịch)
- Giao diện xem lịch sử biến động kho

Tiêu chí hoàn thành:
- Số tồn tính toán chính xác theo các kịch bản kiểm thử
- Không còn bất kỳ điểm cuối nào cập nhật số tồn trực tiếp vào bảng sản phẩm

## Giai đoạn 4 - Quản lý Khách hàng & Đơn hàng (Tuần 6-7)

Mục tiêu:
- Hoàn thiện luồng bán hàng nội bộ

Sản phẩm bàn giao:
- Chức năng CRUD khách hàng + lịch sử mua hàng
- Tạo/Sửa đơn hàng + chi tiết đơn hàng + giảm giá/phương thức thanh toán
- Quy trình trạng thái đơn hàng và trạng thái giao hàng
- Cơ chế tự động trừ kho khi bắt đầu giao hàng

Tiêu chí hoàn thành:
- Luồng xử lý từ lúc tạo đơn -> giao hàng -> hoàn tất/hủy/trả hàng hoạt động chính xác

## Giai đoạn 5 - Tự động hóa Dòng tiền (Tuần 8)

Mục tiêu:
- Tự động hóa việc ghi nhận các khoản thu chi

Sản phẩm bàn giao:
- Chức năng CRUD khoản thu/khoản chi
- Quy tắc tự động đồng bộ:
  - `Đơn hàng đã thanh toán -> Tạo khoản thu`
  - `Nhập kho -> Tạo khoản chi`
- Điểm cuối phục hồi đồng bộ dữ liệu (đảm bảo không trùng lặp)

Tiêu chí hoàn thành:
- Chạy đồng bộ lại nhiều lần không tạo ra các bản ghi trùng lặp dữ liệu

## Giai đoạn 6 - Dashboard & Báo cáo (Tuần 9)

Mục tiêu:
- Xây dựng bộ chỉ số KPI phục vụ báo cáo và trình diễn demo

Sản phẩm bàn giao:
- Các thẻ chỉ số KPI (doanh thu, lợi nhuận, số lượng đơn hàng)
- Biểu đồ xu hướng theo ngày/tuần/tháng
- Bộ lọc dữ liệu theo khoảng thời gian

Tiêu chí hoàn thành:
- Số liệu hiển thị trên Dashboard khớp hoàn toàn với kết quả truy vấn SQL đối chiếu

## Giai đoạn 7 - Đơn hàng Công khai & Thanh toán (Tuần 10)

Mục tiêu:
- Xây dựng kênh đặt hàng trực tuyến cho khách ngoài

Sản phẩm bàn giao:
- Trang đặt hàng: `/:orgSlug/order`
- Form nhập thông tin khách hàng và giỏ hàng
- Cơ chế kiểm tra trạng thái thanh toán tự động (polling)
- Tích hợp SePay hoặc cổng thanh toán giả lập (mock gateway)

Tiêu chí hoàn thành:
- Khách ngoài có thể đặt hàng và hoàn tất thanh toán từ đầu đến cuối

## Giai đoạn 8 - API Ngoại vi & Mã API (Tuần 11)

Mục tiêu:
- Mở cổng kết nối an toàn cho các hệ thống bên thứ ba

Sản phẩm bàn giao:
- Giao diện quản lý mã API: tạo mới/liệt kê/thu hồi
- Các điểm cuối ngoại vi tối thiểu: lấy danh sách sản phẩm và tạo đơn hàng
- Cơ chế băm khóa + Giới hạn tần suất + Kiểm tra IP/Domain

Tiêu chí hoàn thành:
- Script bên thứ ba có thể gọi API thành công bằng mã key
- Các cơ chế giới hạn và bảo mật hoạt động đúng như thiết kế

## Giai đoạn 9 - Hoàn thiện Luận văn (Tuần 12)

Mục tiêu:
- Chốt phiên bản ổn định nhất để bảo vệ

Sản phẩm bàn giao:
- Báo cáo kết quả kiểm thử (Test report)
- Kết quả kiểm tra hiệu năng cơ bản (Performance smoke test)
- Kịch bản và bộ dữ liệu demo cố định
- Tài liệu kiến trúc hệ thống + Hướng dẫn triển khai (Deploy guide)

Tiêu chí hoàn thành:
- Có bản demo chạy ổn định, có phương án phục hồi (rollback) rõ rang

## 3. Kế hoạch cụ thể cho 10 ngày làm việc tiếp theo

Ngày 1-2:
- Viết tài liệu `docs/mvp-scope.md`
- Chốt các module thực hiện và phương án cắt giảm (cut-line)

Ngày 3-4:
- Dựng cấu trúc khung Backend và bộ middleware
- Chuẩn hóa định dạng phản hồi (response) và định dạng lỗi (error)

Ngày 5-6:
- Thiết lập Schema và Migration cho toàn bộ các bảng:
  - `categories` (Danh mục)
  - `products` (Sản phẩm)
  - `stock_transactions` (Giao dịch kho)
  - `customers` (Khách hàng)
  - `orders` (Đơn hàng)
  - `order_items` (Chi tiết đơn hàng)
  - `incomes` (Khoản thu)
  - `expenses` (Khoản chi)
  - `api_keys` (Mã API)

Ngày 7-8:
- Hoàn thiện API cho Sản phẩm/Danh mục
- Hoàn thiện API cho Giao dịch kho và tính toán tồn kho thực tế

Ngày 9-10:
- Xây dựng khung API cho Khách hàng và Quy trình đơn hàng
- Thêm các xử lý tự động (side-effect) cho kho và dòng tiền

## 4. Phương án cắt giảm nếu trễ tiến độ

Ưu tiên giữ lại:
- Sản phẩm
- Kho hàng
- Khách hàng
- Đơn hàng
- Dòng tiền
- Dashboard
- Đơn hàng Công khai (Ưu tiên hơn API ngoại vi)

Có thể trì hoãn:
- Mã API ngoại vi (nếu cần thiết)
- Tự động hóa điểm đặt hàng lại
- Kiểm soát phiên bán hàng POS

## 5. Các chỉ số đo lường tiến độ (KPI)

- % các điểm cuối của module thuộc nhóm P0 đã hoàn thành
- Số lượng các bài kiểm thử tích hợp vượt qua (pass)
- Số lượng lỗi nghiêm trọng phát hiện trong luồng demo chính
- Độ lệch số liệu Dashboard so với kết quả truy vấn SQL đối chiếu thực tế (phải bằng 0)

# Báo cáo Định nghĩa Dự án (Project PDR) - Luận văn tốt nghiệp Trevo

## 1. Mục tiêu đề tài
Trevo là một hệ thống mini-ERP dành cho bán lẻ, được xây dựng như một phiên bản tinh gọn của Ritel nhưng vẫn giữ đầy đủ các luồng nghiệp vụ cốt lõi để phục vụ việc bảo vệ luận văn:

- Quản lý bán hàng
- Quản lý tồn kho
- Quản lý khách hàng
- Quản lý dòng tiền (Thu chi)
- Báo cáo tổng hợp

## 2. Phân tích hiện trạng: Trevo vs Ritel

### Trevo hiện tại
- Backend mới chỉ có tính năng xác thực (auth) và kiểm tra trạng thái (ping)
- Cơ sở dữ liệu (DB) mới có các bảng: auth/organization/member/invitation
- Giao diện Dashboard chưa có dữ liệu nghiệp vụ thực tế

### Ritel hiện tại (Để đối chiếu)
- Khoảng 178 điểm cuối (router) API
- Khoảng 29 lược đồ (schema) DB
- Khoảng 78 đường dẫn (route) web
- Đã có đầy đủ các module của một mini-ERP: sản phẩm, kho, đơn hàng, khách hàng, tài chính, dashboard, trang đơn hàng công khai, mã API ngoại vi

## 3. Tính năng cần đưa từ Ritel vào Trevo

### Nhóm bắt buộc (MVP)

1. Phân quyền RBAC + Quyền sở hữu (Ownership)
- Vai trò `owner/member` (Chủ sở hữu/Thành viên)
- Cấp quyền `:all` (tất cả) và `:own` (cá nhân) cho khách hàng và đơn hàng

2. Mô hình giao dịch kho bất biến (Immutable stock transaction)
- Các loại giao dịch: `in/out/adjustment` (nhập/xuất/điều chỉnh)
- Số lượng tồn kho được tính toán từ tổng các giao dịch, không chỉnh sửa trực tiếp con số tồn

3. Vòng đời đơn hàng kèm tác động phụ (Side-effect)
- Trạng thái `Shipping` (Giao hàng) -> tự động trừ kho
- Trạng thái `Cancel/Return` (Hủy/Trả hàng) từ shipping -> tự động cộng lại kho
- Trạng thái thanh toán `paid` (Đã thanh toán) -> tự động tạo khoản thu (income)

4. Đồng bộ dòng tiền nhất quán (Idempotent cashflow sync)
- Đồng bộ đơn hàng đã thanh toán sang khoản thu
- Đồng bộ nhập kho sang khoản chi
- Có điểm cuối (endpoint) phục hồi dữ liệu khi webhook hoặc side-effect gặp lỗi

5. Trang đơn hàng công khai (Public order) theo `orgSlug`
- Khách hàng ngoài hệ thống tự tạo đơn hàng
- Tự động kiểm tra trạng thái thanh toán (Polling)
- Hỗ trợ SePay hoặc cổng thanh toán giả lập (mock gateway)

6. Mã API cho tích hợp ngoại vi (External API key)
- Các chức năng: Giao diện tạo/thu hồi/liệt kê mã key
- Lưu trữ mã key dưới dạng băm (hash)
- Giới hạn tần suất xử lý (Rate limit) theo từng key
- Kiểm tra bảo mật theo IP/Origin

7. Dashboard chỉ số (KPI)
- Doanh thu, lợi nhuận, xu hướng đơn hàng
- Bộ lọc theo ngày/tuần/tháng
- Đảm bảo số liệu khớp với các truy vấn DB trực tiếp

### Nhóm nên có nếu còn thời gian

- Danh mục sản phẩm phân cấp + Cơ chế giá bán linh hoạt
- Phân công người phụ trách (Assigned owner) cho khách hàng/đơn hàng
- Nhật ký thay đổi (Audit log) tối thiểu về người tạo và thời gian thực hiện

## 4. Gợi ý thêm từ các hệ thống tương tự (ERPNext/Odoo)

1. Tự động hóa điểm đặt hàng lại (Reorder point automation)
- Tự động đề xuất nhập hàng khi tồn kho xuống dưới ngưỡng an toàn
- Giá trị học thuật cao vì giải quyết được bài toán đứt gãy nguồn hàng

2. Quản lý phiên POS (POS opening/closing session)
- Kiểm soát tiền mặt đầu ca và cuối ca làm việc
- Tăng tính chính xác cho báo cáo dòng tiền

3. Bán hàng ngoại tuyến (Offline-first POS sync - Mức độ khó)
- Cho phép bán hàng tạm thời khi mất kết nối mạng
- Tự động đồng bộ lại dữ liệu khi có internet

4. Kết nối phần cứng + Barcode
- Tích hợp máy quét mã vạch / cân điện tử / ngăn kéo đựng tiền
- Tăng tính thực tế khi trình diễn demo

Để đảm bảo tiến độ, chỉ nên chọn tối đa 1 trong 4 gợi ý trên làm tính năng tạo sự khác biệt.

## 5. Phạm vi chốt cho luận văn (Scope)

Trong phạm vi thực hiện (In scope):
- Xác thực + Tổ chức (Auth + Organization)
- Phân quyền RBAC (Chủ sở hữu/Thành viên + Cá nhân/Tất cả)
- Sản phẩm/Danh mục
- Giao dịch kho (Stock Transactions)
- Quản lý khách hàng cơ bản (CRM)
- Đơn hàng + Quy trình trạng thái (Order workflow)
- Thu chi + Tự động đồng bộ
- Phân tích Dashboard
- Trang đơn hàng công khai (Public Order)
- Mã API ngoại vi (External API Key)

Ngoài phạm vi (Out scope):
- Yêu cầu báo giá (RFQ)
- Quản lý hợp đồng
- Quản lý điểm danh
- Quản lý tài liệu
- Máy chủ OAuth đầy đủ

## 6. Tiêu chí nghiệm thu luận văn

1. Quy trình đầy đủ số 1:
- Tạo sản phẩm -> Nhập kho -> Tạo đơn hàng -> Giao hàng -> Thanh toán
- Kết quả: Tồn kho giảm đúng thực tế và khoản thu được tự động tạo

2. Quy trình đầy đủ số 2:
- Khách hàng ngoại vi đặt hàng qua địa chỉ `/:orgSlug/order`
- Theo dõi trạng thái thanh toán cho đến khi hoàn tất

3. Quy trình đầy đủ số 3:
- Tạo API key, sử dụng script bên ngoài để lấy danh sách sản phẩm hoặc tạo đơn hàng
- Kiểm tra tính năng giới hạn tần suất và thu hồi key hoạt động chính xác

4. Kiểm chứng Dashboard:
- Các chỉ số KPI phải trùng khớp với kết quả kiểm tra bằng truy vấn SQL thủ công

## 7. Rủi ro và cách giảm thiểu

- Rủi ro 1: Phạm vi quá rộng dẫn đến trễ tiến độ
  - Giải pháp: Chốt cứng phạm vi MVP ngay tuần đầu tiên, có phương án cắt giảm rõ ràng

- Rủi ro 2: Lỗi sai lệch dữ liệu khi xử lý tự động (side-effect)
  - Giải pháp: Tất cả luồng xử lý kho/đơn hàng/thu chi phải chạy trong giao dịch (transaction) và có kiểm thử tích hợp

- Rủi ro 3: Thanh toán thật khó duy trì ổn định cho demo
  - Giải pháp: Xây dựng cổng thanh toán giả lập (mock gateway) để đảm bảo buổi demo diễn ra suôn sẻ trong mọi tình huống


# Rà soát Logic Trevo

## 1. Mục tiêu rà soát

Tài liệu này tổng hợp kết quả rà soát toàn bộ Trevo theo 3 góc:

- logic nghiệp vụ hiện tại đã chạy được tới đâu
- những điểm rủi ro đã được siết lại trong lần chỉnh sửa này
- những phần còn thiếu và nên bổ sung để dự án hợp lý hơn cho luận văn

## 2. Kết luận ngắn

Trevo hiện không còn ở mức "khung nền". Dự án đã có đủ một MVP mini-ERP rút gọn để làm luận văn:

- quản lý danh mục và sản phẩm
- quản lý kho bằng transaction bất biến
- quản lý khách hàng
- quản lý đơn hàng nội bộ
- đồng bộ thu chi cơ bản
- dashboard tổng quan
- đặt hàng công khai theo `orgSlug`
- tích hợp ngoài bằng API key

Tuy nhiên, trước lần rà soát này còn một số điểm logic chưa chặt, chủ yếu nằm ở `order`, `public order`, `dashboard`, và `frontend flow`.

## 3. Các điểm đã sửa trong lần rà soát này

### 3.1. Logic đơn hàng nội bộ

Đã siết lại các quy tắc chính:

- cho phép chọn đúng `member` phụ trách từ workspace
- chặn trường hợp gán đơn cho member không thuộc tổ chức
- đơn tạo nội bộ nhưng không gắn `customer` vẫn phải có người nhận
- không cho tạo đơn với trạng thái giao hàng đầu vào sai ngữ nghĩa
- không cho chuyển đơn sang `completed` nếu:
  - giao hàng chưa `completed`
  - thanh toán chưa `paid`

Ý nghĩa:

- tránh trạng thái "đơn hoàn thành giả"
- dữ liệu demo khi bảo vệ không bị sai nghiệp vụ
- sát logic vận hành hơn Ritel

### 3.2. Delivery info cho POS nội bộ

Đã chuẩn hóa cách lưu `deliveryInfo` cho đơn tạo từ màn POS nội bộ:

- tên người nhận
- số điện thoại
- địa chỉ giao
- thời gian nhận dự kiến

Ý nghĩa:

- đơn không còn phụ thuộc tuyệt đối vào bảng `customers`
- vẫn hỗ trợ khách lẻ hoặc khách chưa lưu CRM
- frontend order list và dashboard có dữ liệu hiển thị hợp lý hơn

### 3.3. Tối ưu truy vấn danh sách đơn

Đã sửa logic lấy danh sách đơn để tránh fetch kiểu N+1:

- batch lấy `order_items`
- batch lấy `customer`
- gắn lại dữ liệu vào từng đơn

Ý nghĩa:

- list đơn ổn định hơn khi dữ liệu tăng
- frontend filter và phân trang bớt tốn query

### 3.4. Public order và payment callback

Đã chỉnh flow công khai:

- callback thanh toán không chỉ đổi `paymentStatus`
- khi thanh toán thành công, đơn cũng được đẩy sang trạng thái hợp lý hơn

Ý nghĩa:

- luồng public order nhất quán hơn
- demo thanh toán không bị tình trạng "đã thanh toán nhưng đơn vẫn như chưa xác nhận"

### 3.5. Frontend order/customer flow

Đã chỉnh các luồng chính ở frontend:

- danh sách đơn có search/filter/paging
- filter người phụ trách dùng danh sách member thật
- bấm tên khách từ đơn hàng mở được trang chi tiết khách
- tạo đơn mới đi vào trang POS riêng
- trang POS có:
  - chọn khách hoặc khách lẻ
  - chọn người phụ trách
  - nhập giao hàng
  - nhập phí/giảm giá/ghi chú
  - chọn phương thức và trạng thái thanh toán

## 4. Những gì Trevo đang có sau khi rà soát

### Backend

- `category`
- `product`
- `stock`
- `customer`
- `order`
- `cashflow`
- `public-order`
- `api-key`
- `external`
- `workspace`

### Frontend

- dashboard
- danh mục
- sản phẩm
- kho
- khách hàng
- chi tiết khách hàng
- đơn hàng
- tạo đơn kiểu POS
- thu chi
- API key
- public order

### Bảo vệ dữ liệu và phân quyền

- context tổ chức qua `x-organization-id`
- context người dùng qua `x-user-id`
- phân quyền `owner/member`
- phạm vi `all/own`
- API key hash + revoke + rate limit + allow-list cơ bản

## 5. Các điểm còn thiếu nhưng chưa phải blocker

Đây là các phần chưa làm xong, nhưng không làm Trevo "sai". Chúng là phần cần bổ sung để hệ thống chín hơn:

### 5.1. Thiếu trang chi tiết đơn hàng

Hiện tại đơn hàng mới mạnh ở list + POS create + update status.

Thiếu:

- trang detail riêng của đơn
- timeline thay đổi trạng thái
- hiển thị đầy đủ thông tin giao hàng và thanh toán

### 5.2. Chưa có in hóa đơn / xuất phiếu

Rất nên có cho luận văn vì:

- dễ demo
- dễ liên hệ nghiệp vụ thực tế
- tăng tính hoàn thiện

### 5.3. Chưa có UI quản lý thành viên workspace

Backend đã có list member, nhưng Owner chưa có giao diện đủ để:

- xem thành viên
- phân vai trò
- kiểm tra ai đang phụ trách khách/đơn

### 5.4. External API mới ở mức tối thiểu

Hiện đã đủ mức proof-of-concept, nhưng chưa đủ "mở rộng tích hợp" nếu muốn nhấn mạnh hướng platform.

Nên thêm:

- xem chi tiết đơn
- cập nhật trạng thái đơn ở mức kiểm soát
- tạo hoặc đồng bộ khách hàng

### 5.5. Dashboard còn là KPI cơ bản

Đã có nền tảng, nhưng có thể tốt hơn nếu thêm:

- tỉ lệ hoàn tất giao hàng
- tỉ lệ thanh toán thành công
- doanh thu theo người phụ trách
- khách quay lại mua

## 6. Đề xuất bổ sung hợp lý hơn

Không nên bổ sung dàn trải. Nên ưu tiên theo thứ tự:

### Mức 1: Nên làm ngay

1. Trang chi tiết đơn hàng
2. Seed dữ liệu demo cố định
3. Checklist demo bảo vệ
4. Đồng bộ sơ đồ ERD, use-case, sequence theo code hiện tại

### Mức 2: Nên làm nếu còn thời gian

1. In hóa đơn
2. UI quản lý thành viên
3. Mở rộng external API thêm customer/order detail

### Mức 3: Chỉ làm nếu muốn tăng điểm nhấn

1. Reorder point automation
2. POS mở/đóng ca
3. Dashboard nâng cao

## 7. Đề xuất kỹ thuật để logic chặt hơn nữa

Nếu muốn nâng chất lượng lên gần Ritel hơn, các cải tiến hợp lý nhất là:

### 7.1. Reservation stock

Hiện Trevo trừ kho khi sang bước giao hàng. Đây là hợp lý cho MVP.

Nếu nâng cấp tiếp:

- khi đơn `confirmed` có thể giữ chỗ tồn kho
- khi hủy thì giải phóng giữ chỗ

Ưu điểm:

- giảm nguy cơ oversell khi nhiều đơn cùng lúc

### 7.2. Audit log

Nên có bảng hoặc event log cho:

- ai tạo đơn
- ai đổi trạng thái
- khi nào thanh toán
- khi nào hoàn hàng

Ưu điểm:

- báo cáo luận văn chặt hơn
- dễ giải thích trace nghiệp vụ

### 7.3. Payment log riêng

Hiện mới mạnh ở `paymentStatus`.

Nếu muốn mở rộng thật:

- thêm bảng `payment_transactions`
- lưu gateway, mã giao dịch, trạng thái callback

Ưu điểm:

- đủ nền cho tích hợp cổng thanh toán thật sau này

## 8. Trạng thái kiểm thử sau chỉnh sửa

Đã kiểm tra:

- build backend: pass
- build frontend: pass
- integration test backend: pass

Ghi chú:

- frontend vẫn còn cảnh báo bundle lớn, nên về sau tách route-level code splitting

## 9. Kết luận triển khai

Sau lần rà soát này, Trevo đã hợp lý hơn rõ rệt ở phần logic cốt lõi:

- dữ liệu đơn hàng chặt hơn
- flow POS nội bộ sát nghiệp vụ hơn
- public order nhất quán hơn
- docs phản ánh đúng code hơn

Nếu tiếp tục đúng hướng, bước tiếp theo không còn là "cứu dự án" mà là "đóng gói luận văn":

1. hoàn thiện order detail
2. làm seed/demo
3. chốt docs và sơ đồ
4. bổ sung 1 đến 2 điểm nhấn tùy thời gian

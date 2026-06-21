# Kiến thức nền tảng: Hệ thống Hoạch định Nguồn lực Doanh nghiệp (ERP)

Tài liệu này cung cấp nội dung lý thuyết chi tiết về hệ thống ERP, sự chuyển dịch kiến trúc từ các giải pháp quy mô lớn (SAP, Oracle, Odoo) xuống quy mô nhỏ, và cách định vị Trevo như một giải pháp **Mini ERP tối giản (Minimalist ERP)**. Nội dung được cấu trúc để người dùng dễ dàng đưa vào báo cáo đồ án (Chương 2: Kiến thức nền tảng) và slide thuyết trình.

---

## 2.1.6. Hệ thống Hoạch định Nguồn lực Doanh nghiệp (ERP)

### a) Khái niệm và vị trí của ERP trong quản trị doanh nghiệp
**ERP (Enterprise Resource Planning - Hệ thống hoạch định nguồn lực doanh nghiệp)** là một mô hình công nghệ tích hợp toàn bộ các hoạt động sản xuất kinh doanh của một tổ chức vào một hệ thống phần mềm duy nhất. Thay vì vận hành các phần mềm rời rạc cho từng phòng ban (nhập kho riêng, bán hàng riêng, kế toán riêng), ERP kết nối chúng thông qua một cơ sở dữ liệu tập trung (Centralized Database).

```mermaid
flowchart TD
    subgraph ERP System [Hệ thống ERP tập trung]
        DB[(Cơ sở dữ liệu tập trung)]
        
        Sales[Quản lý Bán hàng - SD]
        Stock[Quản lý Kho vận - MM]
        Finance[Kế toán & Tài chính - FI/CO]
        HR[Quản trị Nhân sự - HR]
        Procure[Quản lý Mua hàng - Purchasing]
        
        Sales <--> DB
        Stock <--> DB
        Finance <--> DB
        HR <--> DB
        Procure <--> DB
    end
```

Nhờ cơ sở dữ liệu dùng chung, bất kỳ một giao dịch nào phát sinh ở một đầu (ví dụ: tạo đơn bán hàng) sẽ lập tức cập nhật số liệu ở các đầu khác (trừ tồn kho ở phòng kho, ghi nhận doanh thu ở phòng kế toán, cập nhật lịch sử khách hàng ở CRM). Điều này đảm bảo tính nhất quán của dữ liệu (Single Source of Truth) và giảm thiểu sai sót do nhập liệu thủ công chéo giữa các bộ phận.

---

### b) Dẫn dắt từ các mô hình ERP lớn trên thế giới
Để hiểu rõ cấu trúc ERP, cần phân tích từ các hệ thống tiêu chuẩn toàn cầu đại diện cho ba trường phái kiến trúc và phân khúc thị trường khác nhau:

| Tiêu chí | SAP ERP (Đại diện Enterprise lớn) | Oracle ERP Cloud (Đại diện Cloud/Database lớn) | Odoo (Đại diện Open-Source & Modular) |
| :--- | :--- | :--- | :--- |
| **Phân khúc khách hàng** | Các tập đoàn đa quốc gia, công ty quy mô lớn (Fortune 500). | Doanh nghiệp lớn, tập đoàn tài chính, chuỗi cung ứng toàn cầu. | Doanh nghiệp vừa và nhỏ (SMEs), hộ kinh doanh đang số hóa. |
| **Kiến trúc cốt lõi** | Chia tách module cực kỳ chặt chẽ (FI, CO, MM, SD, PP). Rất khó phá vỡ quy trình chuẩn (Best Practices). | Tích hợp sâu vào cơ sở dữ liệu Oracle DB, xử lý giao dịch thời gian thực cực lớn. | Kiến trúc hướng thành phần (App-based/Modular Monolith), cài đặt module theo nhu cầu. |
| **Mức độ phức tạp** | **Cực kỳ cao**. Yêu cầu đội ngũ chuyên gia tư vấn (Consulting) cấu hình hàng tháng đến hàng năm. | **Rất cao**. Đòi hỏi hạ tầng hoặc nền tảng đám mây lớn, chi phí bản quyền đắt đỏ. | **Trung bình - Thấp**. Thân thiện với nhà phát triển, giao diện dễ tiếp cận, dễ tùy biến. |
| **Chi phí triển khai** | Hàng triệu USD. | Hàng trăm ngàn đến triệu USD. | Hàng ngàn đến chục ngàn USD (hoặc miễn phí bản Community). |

1. **SAP ERP (Đức)**: Được xem là "tiêu chuẩn vàng" của hệ thống ERP thế giới. SAP vận hành dựa trên các quy trình nghiệp vụ chuẩn hóa nghiêm ngặt. Nếu doanh nghiệp muốn dùng SAP, họ thường phải thay đổi quy trình làm việc của mình để khớp với luồng xử lý chuẩn của SAP thay vì tùy biến phần mềm.
2. **Oracle ERP (Mỹ)**: Kết hợp sức mạnh công nghệ cơ sở dữ liệu khổng lồ của Oracle với các module tài chính và chuỗi cung ứng chuyên sâu. Oracle nổi tiếng với khả năng xử lý các báo cáo tài chính hợp nhất đa quốc gia, đa tiền tệ cực kỳ phức tạp.
3. **Odoo (Bỉ)**: Trường phái hiện đại hơn, tiếp cận theo mô hình mã nguồn mở và chia nhỏ thành các ứng dụng độc lập (Apps). Odoo cho phép doanh nghiệp bắt đầu rất nhỏ (chỉ cài app Bán hàng và Kho) rồi mở rộng dần lên (cài thêm Nhân sự, Sản xuất) khi doanh nghiệp lớn lên.

---

### c) Sự chuyển dịch kiến trúc: Từ hệ thống lớn đến quy mô nhỏ
Khi đi từ quy mô tập đoàn lớn (Enterprise) xuống doanh nghiệp nhỏ và vừa (SME) rồi đến hộ kinh doanh cá thể, kiến trúc hệ thống ERP có sự chuyển dịch mang tính bắt buộc để thích ứng với nguồn lực tài chính, kỹ thuật và con người hạn chế:

```mermaid
graph TD
    Enterprise["Tập đoàn lớn (Enterprise)<br>• Hệ thống: SAP / Oracle<br>• Kiến trúc: Multi-tier, Distributed Databases, SOA<br>• Vận hành: Đội ngũ IT chuyên biệt, Data Center riêng"]
    -->
    SME["Doanh nghiệp vừa & nhỏ (SMEs)<br>• Hệ thống: Odoo / ERPNext<br>• Kiến trúc: Single Database, Modular Monolith<br>• Vận hành: Cloud SaaS / Self-host đơn giản"]
    -->
    Micro["Hộ kinh doanh / Shop bán lẻ (Micro/SME)<br>• Hệ thống: Trevo (Mini ERP)<br>• Kiến trúc: Monolith tối giản, API-first, Cloud/Docker<br>• Vận hành: Chủ shop tự quản lý, tự động hóa tối đa"]
```

#### 1. Đơn giản hóa kiến trúc dữ liệu và triển khai
*   **Hệ thống lớn (SAP, Oracle)**: Sử dụng mô hình đa tầng (Multi-tier: Database, Application Server, Presentation Client), phân tán cơ sở dữ liệu (Distributed), tích hợp thông qua Enterprise Service Bus (ESB) phức tạp. Chi phí bảo trì hạ tầng này là một gánh nặng khổng lồ.
*   **Hệ thống nhỏ (Trevo, Odoo, ERPNext)**: Chuyển sang mô hình **Modular Monolith** hoặc nguyên khối tối giản, chạy trên một cơ sở dữ liệu duy nhất (như PostgreSQL). Triển khai dễ dàng thông qua ảo hóa container (Docker Compose) và chạy mượt mà trên các máy chủ ảo VPS giá rẻ.

#### 2. Đơn giản hóa quy trình nghiệp vụ (Business Process Simplification)
*   Doanh nghiệp lớn cần quản lý kiểm toán tài chính nghiêm ngặt (Double-entry accounting với hệ thống tài khoản kế toán Chart of Accounts chi tiết), quản lý sản xuất đa tầng (MRP II), quản lý chuỗi cung ứng logistics quốc tế.
*   Doanh nghiệp nhỏ chỉ cần biết: **Hôm nay bán được bao nhiêu đơn, tiền về túi bao nhiêu, kho còn bao nhiêu hàng để nhập tiếp, và khách hàng trung thành là những ai.** Việc áp dụng một hệ thống kế toán kép hay quản lý đa kho phân tán vào một cửa hàng nhỏ sẽ làm tê liệt vận hành do quy trình nhập liệu quá rườm rà.

---

### d) Từ quy mô nhỏ suy dịch ra các tính năng cốt lõi (Core Focused Features)
Dựa trên tài nguyên tối giản của một SME bán lẻ hoặc hộ kinh doanh, chúng ta có thể suy dịch ra bộ tính năng tối thiểu bắt buộc phải có để hệ thống thực sự tạo ra giá trị mà không gây cồng kềnh:

```
[Mục tiêu: Tối giản quy trình nhập liệu]
   │
   ├──> 1. Nghiệp vụ Bán hàng (Sales & POS)
   │    └── Bán nhanh tại quầy (Keyboard shortcuts) + Trang đặt hàng Online (Storefront)
   │
   ├──> 2. Nghiệp vụ Kho vận (Inventory)
   │    └── Theo dõi tồn kho thực tế + Tự động bảo lưu kho (Soft Reservation) chống oversell
   │
   ├──> 3. Nghiệp vụ Thanh toán & Tài chính (Payment & Cashflow)
   │    └── QR Code động tự sinh + Webhook tự xác nhận giao dịch (SePay) + Dòng tiền thu/chi
   │
   └──> 4. Nghiệp vụ Khách hàng & Loyalty (CRM)
        └── Lưu trữ thông tin liên hệ + Tích điểm đổi quà tự động theo giá trị đơn hàng
```

*   **Bán hàng & POS**: Điểm chạm trực tiếp sinh ra doanh thu. POS phải nhanh để bán tại quầy, đồng thời cần có trang online storefront để khách tự đặt hàng từ xa nhằm giảm tải cho nhân viên.
*   **Tồn kho (Inventory)**: Cần quản lý tồn kho chính xác để tránh tình trạng hết hàng đột ngột hoặc bán vượt quá số lượng thực tế (overselling) khi khách đặt hàng online nhưng chưa thanh toán.
*   **Thanh toán & Dòng tiền**: Tích hợp quét mã QR tự động và webhook ngân hàng. Khi khách trả tiền, hệ thống tự xác nhận và ghi nhận dòng tiền thu/chi phẳng (Cashflow Ledger) thay vì bắt kế toán ngồi so khớp giao dịch ngân hàng thủ công.
*   **CRM & Loyalty**: Ghi nhận lịch sử mua sắm để chăm sóc khách hàng và tích điểm thành viên tự động nhằm giữ chân khách quay lại mua hàng.

---

### e) Định vị Trevo: Mô hình Mini ERP tối giản và tinh gọn
**Trevo** ra đời để giải quyết chính xác bài toán của một hệ thống ERP thu nhỏ, được tinh chỉnh tối đa cho hộ kinh doanh và SME bán lẻ tại Việt Nam:

1.  **Thiết kế Đa tổ chức (Multi-organization Native)**:
    Một tài khoản chủ shop có thể quản lý nhiều chi nhánh/cửa hàng độc lập (tách biệt hoàn toàn về dữ liệu sản phẩm, đơn hàng, khách hàng và nhân viên), giải quyết đúng nỗi đau của việc mở rộng quy mô từ 1 cửa hàng lên chuỗi 2-5 cửa hàng.
2.  **Đơn giản hóa Kế toán & Dòng tiền**:
    Trevo lược bỏ hệ thống kế toán kép (Double-entry) phức tạp của SAP/Odoo. Thay vào đó, hệ thống tích hợp trực tiếp **SePay Webhook** để tự động hóa khâu khớp lệnh dòng tiền. Tiền vào/tiền ra được ghi nhận trực tiếp vào sổ dòng tiền thu/chi phẳng, giúp chủ shop nhìn thấy số liệu lợi nhuận ngay lập tức trên Dashboard.
3.  **Hạ tầng và Khả năng triển khai tối ưu**:
    Thay vì các yêu cầu cài đặt phần cứng phức tạp của SAP, Trevo được đóng gói hoàn toàn trong **Docker Compose**, hỗ trợ cấu hình SSL/TLS tự động qua Caddy. Một nhân sự kỹ thuật thông thường có thể deploy toàn bộ hệ thống lên VPS chỉ trong 30 phút.
4.  **Hội tụ luồng Bán lẻ hiện đại**:
    Trevo kết hợp chặt chẽ giữa ứng dụng POS bán tại quầy (dùng phím tắt tối ưu tốc độ) và trang Storefront công khai cho khách đặt hàng. Quy trình xử lý tồn kho thông qua **Soft Reservation** đảm bảo khi khách đặt đơn online và chờ quét QR, hàng trong kho tạm thời được giữ lại mà không trừ thật, ngăn chặn việc bán trùng sản phẩm hiệu quả.

**Kết luận**: Trevo là câu trả lời cho việc lược bỏ các tính năng thừa của ERP truyền thống, giữ lại những gì cốt lõi nhất và tự động hóa chúng ở mức tối đa bằng kỹ thuật hiện đại, mang lại một trải nghiệm vận hành nhẹ nhàng, tin cậy cho các SME bán lẻ Việt Nam.

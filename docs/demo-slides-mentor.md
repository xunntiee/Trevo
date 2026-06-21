# Trevo — Demo Deck cho Mentor (10 slide, ~12 phút)

> **Mục tiêu**: trình bày Trevo một cách súc tích, đủ sâu để mentor phản biện được cả 3 trục: **kỹ thuật**, **sản phẩm/business**, và **quy trình đồ án**. Mỗi slide có: nội dung lên slide (bullet) + speaker note + dự đoán câu mentor có thể hỏi.

---

## Slide 1 — Title / Mở đầu

**Nội dung lên slide**

- **Trevo** — Hệ thống quản lý bán hàng đa-tổ-chức (multi-organization SaaS)
- Một tài khoản → quản lý nhiều cửa hàng độc lập trong cùng một phiên
- Lấy cảm hứng và tham khảo từ **Ritel**; em đã xin phép anh Nhật trước khi phát triển Trevo
- Cảm ơn anh Nhật đã cho phép em tham khảo Ritel để làm đồ án Trevo
- Tên trình bày / MSSV / Nhóm / Mentor / Ngày
- Một câu định vị: _"Bán hàng + tồn kho + thanh toán + analytics cho SME Việt Nam, multi-tenant ngay từ ngày đầu."_

**Speaker note (30s)**

> "Sau đây em xin trình bày về dự án của mình, dự án của em có tên là Trevo, là một dự án làm về mini ERP cho hộ kinh doanh và SME Việt Nam. Trevo tập trung vào các nghiệp vụ cốt lõi như bán hàng, tồn kho, thanh toán và báo cáo cơ bản, với định hướng multi-organization ngay từ kiến trúc để một chủ có thể quản lý nhiều cửa hàng trong cùng một tài khoản nhưng dữ liệu, nhân viên và phân quyền vẫn tách biệt. Dự án này có tham khảo từ Ritel, và em đã xin phép anh Nhật trước khi dùng ý tưởng đó làm nền để phát triển Trevo. Trong phần trình bày hôm nay, em sẽ đi lần lượt qua vấn đề thực tế, giải pháp em chọn, demo chức năng chính, kiến trúc hệ thống, các điểm kỹ thuật đáng chú ý, rồi kết thúc bằng hạn chế và hướng phát triển tiếp theo."

---

## Slide 1.1 — Bối cảnh & Định vị ERP (ERP Context & Positioning)

**Nội dung lên slide**

- **ERP (Enterprise Resource Planning)**: Hệ thống tích hợp toàn diện thông tin & nghiệp vụ cốt lõi
- **Sự chuyển dịch từ quy mô lớn xuống nhỏ**:
  - *Quy mô lớn (SAP/Oracle)*: Kiến trúc phân tán đa tầng phức tạp, chi phí cao, quy trình cứng nhắc.
  - *Quy mô vừa (Odoo)*: Mô hình mã nguồn mở, kiến trúc modular lắp ghép linh hoạt.
  - *Quy mô siêu nhỏ & SME (Trevo)*: Mô hình tối giản (**Minimalist ERP**), tập trung nghiệp vụ sinh tử.
- **Tại sao là Trevo?**
  - Giải quyết bài toán cốt lõi: POS bán hàng + Tồn kho (Soft Reservation) + Thanh toán tự động (SePay webhook)
  - Khả năng đa tổ chức (Multi-organization) quản lý chuỗi 2-5 cửa hàng tập trung trên 1 tài khoản
  - Kiến trúc tinh gọn (Modular Monolith, PostgreSQL), đóng gói Docker Compose dễ self-host

**Speaker note (60s)**

> "Trước khi đi vào mục tiêu cụ thể của đồ án, em xin trình bày sơ lược về bối cảnh khái niệm ERP và định vị sản phẩm. Thông thường khi nói đến ERP, chúng ta hay nghĩ đến các hệ thống đồ sộ như SAP hay Oracle dành cho tập đoàn lớn với quy trình rất phức tạp và chi phí hàng triệu USD, hoặc Odoo dành cho các doanh nghiệp vừa và nhỏ với kiến trúc dạng modular. Tuy nhiên đối với các hộ kinh doanh cá thể hay cửa hàng bán lẻ quy mô nhỏ tại Việt Nam, họ không có nguồn lực vận hành các hệ thống cồng kềnh như vậy. Họ chỉ cần giải quyết các bài toán sống còn: Bán hàng nhanh, quản lý kho chính xác chống bán quá đà (overselling), và tự động khớp dòng tiền thanh toán ngân hàng. Vì vậy, Trevo được thiết kế và định vị như một mô hình 'Mini ERP tối giản' (Minimalist ERP). Chúng em lược bỏ toàn bộ các module cồng kềnh (như kế toán kép sâu, MRP II sản xuất), giữ lại và tối giản hóa 4 trục nghiệp vụ lõi trong một kiến trúc nguyên khối modular dễ self-host và có khả năng đa tổ chức ngay từ đầu."

**Mentor có thể hỏi**

- _"Vì sao các SME không chọn Odoo mà lại nên chọn một hệ thống như Trevo?"_ → Odoo dù modular nhưng vẫn cần cấu hình phức tạp, giao diện chưa tối ưu sâu cho bán lẻ Việt Nam (như unaccent search, SePay QR payments, timezone). Trevo mang lại trải nghiệm 'may đo' tinh gọn nhất, cài đặt và chạy ngay qua Docker.

---

## Slide 2 — 1.1 Mục tiêu đồ án

**Nội dung lên slide**

- **Mục tiêu tổng quát**
- Xây dựng Trevo như một hệ thống mini ERP hỗ trợ quản lý bán hàng cho hộ kinh doanh và SME

- **Mục tiêu cụ thể**
- Quản lý đa tổ chức trên một tài khoản, tách biệt dữ liệu và phân quyền theo từng cửa hàng
- Hỗ trợ quy trình bán hàng đa kênh: POS tại quầy và storefront online
- Quản lý tồn kho chính xác với cơ chế soft reservation cho đơn online pending
- Tích hợp thanh toán QR và webhook để tự động cập nhật trạng thái đơn hàng
- Cung cấp báo cáo vận hành cơ bản (doanh thu, đơn hàng, tồn kho) phục vụ theo dõi hằng ngày
- Thiết kế hệ thống theo hướng dễ triển khai, có thể self-host và mở rộng tích hợp sau này

**Speaker note (60s)**

> "Mục tiêu của đồ án là xây dựng một hệ thống mini ERP có thể giải quyết những vấn đề vận hành phổ biến của hộ kinh doanh và SME nhỏ. Trong đó, em ưu tiên ba nhóm mục tiêu chính: một là quản lý tập trung nhiều cửa hàng trên cùng tài khoản nhưng vẫn tách biệt dữ liệu; hai là xử lý trọn vòng đời đơn hàng từ POS đến online, bao gồm thanh toán và cập nhật trạng thái tự động; ba là kiểm soát tồn kho và số liệu vận hành đủ chính xác để ra quyết định hằng ngày. Ngoài mục tiêu chức năng, em cũng đặt mục tiêu kỹ thuật là hệ thống phải triển khai được bằng Docker, có tài liệu và có thể mở rộng thêm tích hợp trong các giai đoạn tiếp theo."

**Mentor có thể hỏi**

- _"Vì sao mục tiêu dừng ở mini ERP, chưa làm full ERP?"_ → scope đồ án ưu tiên nghiệp vụ lõi (sales, stock, payment, report) để đảm bảo hoàn thiện end-to-end và triển khai được.
- _"Mục tiêu nào là ưu tiên cao nhất?"_ → quản lý đa tổ chức + tồn kho đúng + thanh toán tự động, vì tác động trực tiếp tới vận hành hằng ngày.

---

## Slide 3 — Giải pháp & Tính năng cốt lõi (Business)

**Nội dung lên slide** (chia 4 nhóm, mỗi nhóm 2-3 dòng)

| Nhóm                       | Tính năng                                                                                           |
| -------------------------- | --------------------------------------------------------------------------------------------------- |
| **Bán hàng**               | POS có keyboard shortcut, public storefront `/{orgSlug}/order`, đơn nội bộ + đơn online, in hoá đơn |
| **Tồn kho**                | Atomic stock decrement, soft reservation cho đơn pending, nhập/xuất/điều chỉnh, lịch sử             |
| **Khách hàng & Loyalty**   | CRM cơ bản, debt/credit, điểm thưởng + tier (Member/Silver/Gold/Platinum) tự sync                   |
| **Thanh toán & Tài chính** | SePay QR (POS + public), outbox pattern, dòng tiền (income/expense), dashboard daily metrics        |
| **Đa tổ chức & quyền**     | Better-auth organization plugin, job-role matrix với scope `all`/`own`, last-owner guard            |
| **Tích hợp**               | External API key cho B2B, OpenAPI/Swagger, Prometheus metrics, health checks                        |
| **AI assistant (roadmap)** | Hỏi đáp số liệu kinh doanh, cảnh báo bất thường, gợi ý vận hành theo dữ liệu của từng organization  |

**Speaker note (45s)**

> "6 nhóm tính năng. Trục core là Bán hàng + Tồn kho + Thanh toán. Khác biệt em tự hào nhất: (1) loyalty tier tự sync từ đơn paid — không cần admin chỉnh tay, (2) external API key cho phép tích hợp B2B mà không phải share password, (3) job-role matrix có scope all/own — manager xem tất cả đơn, staff chỉ xem đơn mình tạo."

> "Ngoài ra, em cũng định hướng Trevo có AI assistant ở pha tiếp theo. Em chưa trình bày như một tính năng đã hoàn thành, mà xem đây là hướng mở rộng rất tự nhiên vì hệ thống đã có dữ liệu chuẩn hóa, dashboard aggregate và permission theo organization."

## Slide 4 — Live Demo Flow (~3-4 phút)

**Mentor có thể hỏi**

- _"Loyalty tier sync bằng cách nào, có race condition không?"_ → Atomic conditional UPDATE: `UPDATE customers SET points = points - X WHERE points >= X RETURNING` — chống redeem âm; tier recalculate từ ledger event-sourced.

---

## Slide 3.1 — Trevo khác gì với Ritel?

**Nội dung lên slide**

> Không trình bày theo kiểu “Trevo hơn Ritel toàn diện”, mà trình bày theo kiểu:
> **Ritel là nguồn cảm hứng về bài toán thực tế; Trevo là phần em tự thiết kế và hiện thực theo hướng khác.**

| Trục                | Ritel là nguồn cảm hứng                                  | Trevo khác / cải tiến theo hướng riêng                                                                                                     |
| ------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Định vị**         | Gợi cho em bài toán quản lý bán hàng thực tế ở SME       | Trevo đi theo hướng **mini ERP đa tổ chức**, nhấn mạnh khả năng một tài khoản quản lý nhiều workspace độc lập                              |
| **Triển khai**      | Là benchmark để em học cách một sản phẩm retail vận hành | Trevo ưu tiên **self-host / Docker / Caddy / GitHub Actions**, phù hợp demo kỹ thuật và khách có đội ngũ IT nhỏ                            |
| **Mô hình dữ liệu** | Cho em hình dung luồng bán hàng, kho, khách hàng         | Trevo thiết kế lại theo **multi-organization native**: hầu hết bảng nghiệp vụ có `organizationId`, auth + org context đi từ đầu            |
| **Tồn kho online**  | Gợi ra bài toán oversell khi có đơn chờ thanh toán       | Trevo dùng **soft reservation** với `stock_reservations` + `expires_at`, nên pending order không trừ kho thật ngay                         |
| **Thanh toán**      | Gợi ra nhu cầu QR payment và callback                    | Trevo thêm **outbox pattern** với `payment_events`, worker retry độc lập, tránh trạng thái “khách trả tiền nhưng side effect fail”         |
| **Phân quyền**      | Gợi ý bài toán owner/staff                               | Trevo hiện thực **job-role matrix + scope `all`/`own`**, không dừng ở admin/user đơn giản                                                  |
| **Tích hợp**        | Gợi ý việc cần mở hệ thống ra bên ngoài                  | Trevo thêm **external API bằng `x-api-key`**, Swagger/OpenAPI, health check, metrics để thân thiện hơn với dev/integration                 |
| **Analytics**       | Gợi ý cần có dashboard vận hành                          | Trevo thêm **daily aggregate table** `order_daily_metrics` để dashboard đọc nhanh hơn, giảm rất nhiều query runtime                        |
| **Hướng AI**        | Có thể tập trung mạnh vào flow vận hành hiện tại         | Trevo có nền dữ liệu phù hợp để phát triển **AI assistant theo org**, ví dụ hỏi đáp doanh thu, cảnh báo tồn kho, gợi ý sản phẩm/khách hàng |

**3 điểm nên nhấn mạnh khi nói**

1. **Trevo không cố sao chép toàn bộ feature của Ritel.** Em chỉ tham khảo bài toán và ngữ cảnh vận hành, còn phần mô hình dữ liệu, middleware, queue, outbox, reservation là em tự thiết kế.
2. **Khác biệt lớn nhất của Trevo nằm ở chiều sâu kỹ thuật**, không phải chỉ ở số lượng màn hình. Em giải quyết các ca khó như oversell, callback payment, tenant isolation, deploy production.
3. **Trevo thiên về platform hóa sớm hơn**: có external API, CI/CD, Docker production, health/metrics, nên phù hợp như một nền tảng kỹ thuật để mở rộng tiếp.
4. **Trevo cũng có hướng đi AI rõ ràng hơn**: không phải chatbot chung chung, mà là assistant gắn trực tiếp với dữ liệu order, stock, customer và permission của từng organization.

**Speaker note (45-60s)**

> "Em xin nói rất rõ: Trevo có tham khảo Ritel như một nguồn cảm hứng về bài toán bán hàng thực tế, và em đã xin phép trước. Tuy nhiên Trevo không đi theo hướng copy lại chức năng từng màn hình. Phần em tập trung làm khác là tầng thiết kế kỹ thuật và khả năng mở rộng. Ví dụ, Trevo có multi-organization native ngay từ schema và middleware; có soft reservation để đơn online pending không làm kho bị trừ ảo; có outbox pattern cho payment callback để side effect như loyalty và cashflow được retry an toàn; và có daily aggregate table để dashboard nhanh hơn ở quy mô dữ liệu lớn. Nói ngắn gọn, Ritel cho em góc nhìn sản phẩm thực tế, còn Trevo là cách em tự hiện thực lại bài toán đó theo hướng chặt hơn về kiến trúc, dễ self-host hơn, và dễ tích hợp/mở rộng hơn."

**Mentor có thể hỏi**

- _"Cụ thể Trevo hơn ở đâu, chứ nhìn business flow có vẻ giống?"_ → trả lời: Trevo hơn ở **implementation depth**: multi-org native, soft reservation, outbox, aggregate table, external API, CI/CD và production deploy path. Đây là những phần không chỉ để demo mà để hệ thống chạy ổn hơn khi có nhiều người dùng hoặc có callback bất đồng bộ.
- _"Cái nào là ý tưởng gốc của Ritel và cái nào em tự làm?"_ → trả lời: ý tưởng gốc em tham khảo là bài toán retail vận hành thực tế. Còn các thực thi như `payment_events` outbox, `stock_reservations`, `order_daily_metrics`, `require-org-context`, permission matrix `all/own`, Docker/Caddy release flow là thiết kế và code của Trevo.
- _"Nếu không so sánh số lượng tính năng, vì sao em nói Trevo có cải tiến?"_ → trả lời: vì em cải tiến ở **độ an toàn và khả năng mở rộng của hệ thống**. Ví dụ đơn pending không trừ kho thật; payment callback không làm hỏng trạng thái đơn nếu worker fail; dashboard không phụ thuộc hoàn toàn vào raw aggregate query.
- _"AI assistant của Trevo là ý tưởng marketing hay có cơ sở kỹ thuật?"_ → trả lời: có cơ sở kỹ thuật rõ ràng. Trevo đã có dữ liệu chuẩn hóa theo org, `order_daily_metrics`, RBAC, external/internal API surface và log/metrics; vì vậy AI assistant có thể triển khai theo hướng tool-based, read-only trước, rồi mới mở rộng sang gợi ý chủ động.
- _"Có rủi ro bản quyền/độc quyền khi tham khảo Ritel không?"_ → trả lời: em đã xin phép tham khảo ý tưởng, Trevo có codebase riêng, mô hình dữ liệu và kiến trúc triển khai riêng. Nếu cần, em sẵn sàng ghi rõ Ritel là nguồn cảm hứng trong README/phần cảm ơn của đồ án.

---

## Slide 4 — Live Demo Flow (~3-4 phút)

**Nội dung lên slide** (checklist — vừa nói vừa demo)

1. Login owner `owner.demo@trevo.local` → switch giữa 2 org
2. Tạo sản phẩm + nhập kho 10 cái
3. Vào POS: bán 3 cái bằng keyboard shortcut (F2 add, Ctrl+Enter submit)
4. Mở public storefront `/{orgSlug}/order` ở tab ẩn danh → khách đặt 2 cái → SePay QR → webhook xác nhận paid
5. Quay lại dashboard: tồn kho 5, doanh thu cập nhật, loyalty point cộng cho khách
6. Mở Swagger `/docs` chỉ external API + auth key

**Speaker note (3 phút)**

> "Em demo trực tiếp 6 bước này. Nếu có sự cố mạng/webhook, em đã chuẩn bị video backup 90 giây. Quan trọng nhất là bước 4-5: cho mentor thấy lúc đơn ở trạng thái pending thì kho chỉ bị _reserve_, dashboard chưa tính doanh thu; chỉ sau khi SePay webhook xác nhận thành công, kho mới thật sự bị trừ và doanh thu mới được ghi nhận."

**Mentor có thể hỏi**

- _"Nếu webhook xác nhận thanh toán fail thì sao?"_ → Outbox pattern: payment confirm chỉ atomic update payment + orders + insert `payment_events`. Side effects (income, loyalty) chạy ở worker với retry độc lập — không mất event dù worker crash.
- _"Backup nếu demo lỗi?"_ → có video record + screenshot deck phụ.

---

## Slide 5 — Kiến trúc tổng quan (Tech)

**Nội dung lên slide** (1 sơ đồ đơn giản + bảng stack)

```mermaid
flowchart TB
     U[End User]
     POS[POS / Browser]
     STOREFRONT[Public Storefront]

     CADDY[Caddy Reverse Proxy]
     API[Server - Trevo Backend]

     DB[(PostgreSQL 15)]
     REDIS[(Redis Cache)]
     WORKER[BullMQ Workers]
     SEPAY[SePay Webhook]
     EXT[External API Client]

     U -- "1. Thao tác bán hàng" --> POS
     U -- "2. Đặt hàng online" --> STOREFRONT

     POS -- "HTTPS" --> CADDY
     STOREFRONT -- "HTTPS" --> CADDY
     CADDY --> API

     API -- "/api/v1 (session + org context)" --> POS
     API -- "/api/public (org slug)" --> STOREFRONT
     EXT -- "x-api-key /api/external" --> API

     API <--> DB
     API <--> REDIS
     API --> WORKER
     WORKER --> DB

     SEPAY -- "3. Payment callback" --> API
     API -- "4. Update order + outbox event" --> DB
```

| Lớp           | Công nghệ                                                                         |
| ------------- | --------------------------------------------------------------------------------- |
| Backend       | Express + TypeScript, Drizzle ORM, Zod validation, better-auth                    |
| Frontend      | React 19, Vite, TanStack Query, Radix UI, Tailwind v4                             |
| Data          | PostgreSQL 15 (money = `bigint` VND, JSON = `jsonb`, `unaccent` tiếng Việt)       |
| Async         | BullMQ trên Redis: email, payment-events, cashflow-sync, metrics-refresh, cleanup |
| Observability | Winston structured log, Prometheus `/metrics`, Sentry (optional), Swagger UI      |
| Deploy        | Docker Compose + Caddy, GitHub Actions release pipeline                           |

**Speaker note (60s)**

> "Kiến trúc là modular monolith — em chủ động chưa tách microservice vì scope SME. Điểm cần nhấn: 3 API surface tách hẳn ra route khác nhau, mỗi cái có middleware auth riêng. Multi-tenant bằng `organizationId` foreign key trên mọi domain table, cộng middleware `require-org-context` verify session user thật sự là member của org đó — defense in depth."

**Mentor có thể hỏi**

- _"Sao không microservice?"_ → trade-off: monolith deploy đơn giản hơn cho scope SME, tránh distributed transaction. Module boundary đã rõ → khi cần tách thì refactor được.
- _"Multi-tenant kiểu shared DB / shared schema có rò rỉ data không?"_ → mọi query bắt buộc filter `organizationId`; middleware `require-org-context` chặn ở entry; có audit log; không dùng RLS nhưng có thể bật sau.

---

## Slide 6 — 4 Điểm kỹ thuật đáng nói (Tech deep-dive)

**Nội dung lên slide** (4 ô)

| #   | Pattern                                            | Vấn đề giải quyết                                                                                                                                                          |
| --- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Outbox pattern** cho payment callback            | Atomic update payment + order, side effect (income, loyalty) chạy worker → idempotent, retry độc lập, không mất event nếu worker crash                                     |
| 2   | **Soft stock reservation** cho public order        | Đơn pending không trừ kho cứng — chỉ INSERT `stock_reservations(expires_at)`. Available = `currentStock - SUM(active reservations)`. Consume khi paid, release khi timeout |
| 3   | **Daily aggregate table** `order_daily_metrics`    | Dashboard từ ~26 query xuống ~3-6 query. Refresh async qua BullMQ với jobId dedup                                                                                          |
| 4   | **Atomic conditional UPDATE** cho concurrent state | `UPDATE counter SET used = used + 1 WHERE used < limit RETURNING` — chống race khi 2 user dùng cùng mã giảm giá / redeem điểm cùng lúc                                     |

Phụ lục (bonus nếu còn thời gian):

- Timezone-aware aggregation: `date(col AT TIME ZONE 'Asia/Ho_Chi_Minh')` ở mọi day-bucket
- Vietnamese unaccent search bằng PostgreSQL `unaccent` extension
- Money lưu `bigint` (whole VND) — không float drift

**Speaker note (90s)**

> "Em chọn 4 pattern này vì nó giải bài toán thật chứ không phải show off. Outbox: trước khi áp dụng, nếu worker chết giữa lúc cộng điểm thưởng thì khách mất điểm; sau khi áp dụng, event nằm trong DB, worker restart sẽ retry. Soft reservation: trước đây em trừ kho ngay khi tạo public order → khách thử kéo giỏ rồi bỏ → kho âm/khoá ảo; giờ chỉ reserve có hạn 15 phút. Daily aggregate: dashboard ngày đầu mở mất 2-3s vì 26 query gom doanh thu theo ngày — giờ <300ms."

**Mentor có thể hỏi**

- _"Outbox của em có double-process không?"_ → có check `processed_at` + `lockInternalOrderTx` row-update để serialize callback; unique `(provider, providerTransactionId)` chặn duplicate insert.
- _"Reservation expires bằng cách nào?"_ → BullMQ scheduled job quét và release; reservation cũng có index `(productId, expiresAt)` để query available stock nhanh.
- _"Daily aggregate có lệch khi insert đơn cũ ngày trước?"_ → refresh job rebuild bucket theo `orderDate`; nếu sửa đơn cũ thì queue refresh đúng ngày đó.

---

## Slide 7 — Chất lượng & Quy trình kỹ thuật (Process + Tech)

**Nội dung lên slide**

**Testing**

- Backend: Jest unit (6 suites, 21 tests) + 5-flow smoke integration
- Frontend: Vitest (4 suites)
- Redis cache verification script
- Load test harness (autocannon) cho public catalog

**CI/CD** (GitHub Actions `ci.yml` + `release.yml`)

- Build backend + frontend
- Migrate DB
- Run all tests
- Docker stack smoke
- Release pipeline: build & push backend / migrate / frontend images

**Observability sẵn sàng cho prod**

- `/health/live`, `/health/ready` (DB + Redis readiness)
- Prometheus `/metrics` (counter custom: payment-events, refresh jobs)
- Winston structured log + request ID
- Sentry DSN optional qua env

**Production-ready deploy**

- Docker Compose `docker-compose.prod.yml` + Caddy TLS tự động
- 2 subdomain: `app.example.com` + `api.example.com`
- Real SMTP (Brevo/SendGrid), Mailpit chỉ cho local dev

**Speaker note (45s)**

> "Slide này để chứng minh project không chỉ chạy được mà còn deploy được. Em có pipeline CI chạy mọi PR, có release pipeline build Docker image, có 2 file env example cho dev và prod tách bạch, có Caddy config sẵn. Mentor thật sự push to prod được trong 30 phút nếu có VPS."

**Mentor có thể hỏi**

- _"Test coverage bao nhiêu %?"_ → trả lời thật: unit ~X%, ưu tiên cover business-critical (payment, stock, loyalty) thay vì chạy theo % cosmetic.
- _"Có load test thực tế chưa?"_ → autocannon smoke test public catalog, output JSON + HTML report; mới ở mức smoke, chưa stress test với 10k concurrent.

---

## Slide 8 — Quy trình & Số liệu đồ án (Process)

**Nội dung lên slide**

**Timeline (gọn)**

- Tháng 1-2: Khảo sát + design (use case, ERD, kiến trúc)
- Tháng 3-4: Build core (auth, product, order, POS)
- Tháng 5: Public storefront + SePay + dashboard
- Tháng 6: **Audit & technical debt** (34 task) + production deploy + slide

**Số liệu**

- Backend: ~30 module, schema có 18 migration, file lớn nhất `order.service.ts` (1024 LOC sau split từ 1670)
- Frontend: code-split route-level, lazy load mọi page
- 8 migration mới từ lúc audit: jsonb, money→bigint, daily metrics, payment outbox, stock reservation, unaccent…
- 144 toast call migrate sang helper dedup, 19 number input migrate sang `<IntegerInput>`

**Tài liệu** (xem `docs/`)

- [architecture.md](architecture.md), [roadmap.md](roadmap.md), [TREVO_AUDIT.md](../TREVO_AUDIT.md) (~30k chars)
- Use case diagram, ERD, deployment doc, load test doc

**Speaker note (60s)**

> "Em muốn cho mentor thấy không phải code xong là xong. Em chủ động làm audit doc, list 34 task technical debt, rồi trả từng task có git commit traceable. Slide này không có gì mới về tính năng mà là minh chứng quy trình: design → build → audit → refactor → deploy. File `TREVO_AUDIT.md` em để sẵn nếu mentor muốn đọc sâu phần trade-off."

**Mentor có thể hỏi**

- _"Em làm một mình hay nhóm?"_ → trả lời thật.
- _"Phần nào khó nhất?"_ → outbox + soft reservation, vì phải nghĩ lại flow payment đã code sẵn và migrate data không downtime.

---

## Slide 9 — Hạn chế, Roadmap & AI Assistant (Trung thực)

**Nội dung lên slide** — _chia 2 cột_

**Trevo **chưa** phải full ERP — em thẳng thắn**

- Chưa có **double-entry accounting** (Chart of Accounts, Journal, Trial Balance). `incomes`/`expenses` mới là ledger phẳng
- **Single warehouse**: `products.currentStock` là scalar, chưa có locations/transfers/batches/serials
- Chưa có **CRM funnel** (lead → opportunity → quote → SO → invoice tách bạch)
- Chưa có **webhook out** — external API mới pull
- Upload local disk → chưa scale horizontal được (cần object storage S3/MinIO)
- Test coverage **business-critical** đã ổn, **UI test** còn mỏng
- Payment hiện dùng SePay v1; chưa mở rộng thêm đa nhà cung cấp như MoMo/ZaloPay

**Roadmap** (xem [phase-d-business-roadmap.md](phase-d-business-roadmap.md))

- Phase 1: multi-warehouse + transfer
- Phase 2: double-entry kế toán + báo cáo P&L
- Phase 3: object storage + horizontal scale
- Phase 4: webhook out + Momo/ZaloPay
- Phase 5: AI assistant (read-only Q&A theo org)
- Phase 6: anomaly detection + smart suggestion
- Phase 7: i18n (en/vi) + multi-currency

**AI assistant em định hướng như thế nào**

- **Mức 1 — Read-only Q&A**: hỏi “Doanh thu tuần này so với tuần trước?”, “Top 5 sản phẩm bán chạy?”, “Khách nào mua nhiều nhất?”
- **Mức 2 — Anomaly detection**: cảnh báo doanh thu giảm mạnh, sản phẩm xuống dưới reorder point, khách hàng VIP lâu không quay lại
- **Mức 3 — Smart suggestion**: gợi ý nhập hàng, gợi ý bán kèm, gợi ý thời điểm chạy khuyến mãi
- **Nguyên tắc an toàn**: assistant chỉ đọc dữ liệu theo `organizationId`, tôn trọng RBAC, ưu tiên query qua safe view / aggregate thay vì cho model truy cập SQL thô

**Speaker note (45s)**

> "Em chủ động list hạn chế để mentor không phải đào ra. Quan trọng nhất: Trevo là _mini-ERP cho SME bán lẻ_, không claim là Odoo. Nếu mentor hỏi 'thiếu cái gì so với Odoo' em đã có sẵn câu trả lời ở roadmap. Đồng thời em cũng thêm một hướng phát triển mà em cho là có giá trị cạnh tranh hơn trong tương lai: AI assistant gắn trực tiếp với dữ liệu vận hành của từng organization, nhưng em đặt nó ở roadmap chứ không thổi phồng như tính năng đã hoàn thiện."

**Mentor có thể hỏi (sharp)**

- _"Vậy giá trị thật của em là gì khi Odoo, ERPNext free và đầy đủ hơn?"_ → định vị: (1) UX Việt hoá thật (unaccent search, SePay native, timezone HCM), (2) onboarding 1 ngày thay vì 1 tháng, (3) self-host dễ với Docker, (4) source code đọc được, dev Việt mở rộng dễ.
- _"Tại sao không xài Odoo và customize?"_ → đúng là phương án thực dụng cho khách hàng, nhưng đồ án này em muốn show năng lực thiết kế hệ thống, không phải tích hợp.
- _"AI assistant có phải phần nói cho hay không?"_ → trả lời: không. Em đặt nó sau khi nền dữ liệu và permission đã đủ chặt. Trevo có `order_daily_metrics`, customer/order/product schema rõ ràng, nên AI có thể bắt đầu từ read-only analytics assistant trước khi đi tới recommendation.
- _"Làm sao tránh AI bịa hoặc đọc nhầm dữ liệu của org khác?"_ → trả lời: không cho model truy cập DB tự do; chỉ cho gọi tool/view an toàn đã filter `organizationId`, có log, có RBAC và có thể cache câu trả lời read-only.

---

## Slide 10 — Tổng kết & Q&A

**Nội dung lên slide**

**Đã làm được**

- Multi-tenant SaaS pattern chuẩn từ ngày đầu
- 4 pattern kỹ thuật đáng kể: outbox, soft reservation, daily metrics, atomic UPDATE
- Production-ready deploy (Docker + Caddy + CI/CD)
- 34 task technical debt closed sau audit

**Đã học được**

- Trade-off giữa "đúng học thuật" và "đủ cho scope"
- Refactor code mình viết — đau nhưng cần thiết
- Đo lường (Prometheus + load test) trước khi tối ưu

**Repo / Demo**

- GitHub: `<link>`
- Live demo: `<URL>` (nếu có)
- Tài khoản: `owner.demo@trevo.local` / `TrevoDemo123!`

**Cảm ơn mentor — Q&A**

**Speaker note (30s)**

> "Em cảm ơn mentor đã nghe. Em sẵn sàng nhận phản biện ở mọi góc: kỹ thuật, sản phẩm, quy trình. Có 3 chỗ em đặc biệt mong nghe góp ý: (1) lựa chọn monolith vs microservice cho scope này, (2) có nên đầu tư double-entry accounting hay tập trung vào tính năng SME thực tế hơn, (3) định vị product so với KiotViet/Sapo."

---

# Phụ lục A — Bộ câu hỏi mentor hay hỏi (chuẩn bị trước)

### Về kỹ thuật

| Câu hỏi                                           | Cách trả lời ngắn                                                                                                                                                   |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sao chọn Express thay vì NestJS / Fastify?        | Express + Drizzle đủ nhẹ, không cần DI container; scope không cần Nest-level cấu trúc; Fastify nhanh hơn nhưng ecosystem better-auth/middleware Express ổn định hơn |
| Tại sao Drizzle thay vì Prisma?                   | Drizzle gần SQL hơn, type inference tốt với schema phức tạp, migration text-based dễ review trong PR                                                                |
| Multi-tenant kiểu shared schema có an toàn không? | Có middleware verify membership; mọi query filter `organizationId`; có thể bật Postgres RLS sau nếu compliance yêu cầu                                              |
| Sao không dùng GraphQL?                           | Client là 1 frontend duy nhất, không có over-fetch nghiêm trọng; REST + TanStack Query đủ; OpenAPI tự sinh cho external API quan trọng hơn                          |
| Caching strategy?                                 | Redis cache catalog với prefix-scan invalidation, TTL 5 phút; dashboard cache tại aggregate table                                                                   |
| Xử lý concurrent payment callback?                | Outbox + unique `(provider, providerTransactionId)` + row lock                                                                                                      |

### Về sản phẩm/business

| Câu hỏi                                                          | Cách trả lời ngắn                                                                                  |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Khách hàng mục tiêu cụ thể?                                      | Chủ chuỗi 2-5 cửa hàng đa ngành, không đủ budget thuê dev nhưng có người biết tech để self-host    |
| Monetization?                                                    | Self-host miễn phí (open-source), bản hosted tính theo org thay vì branch (đảo ngược KiotViet)     |
| Khác biệt với KiotViet/Sapo/Misa?                                | Open-source, multi-org native, job-role matrix tuỳ biến, dev-friendly API                          |
| Thị trường mục tiêu Việt Nam có chấp nhận open-source POS không? | Phần khách thiên tech (cafe specialty, shop online) có; phần SME truyền thống cần partner tích hợp |

### Về quy trình/đồ án

| Câu hỏi                                  | Cách trả lời ngắn                                                                      |
| ---------------------------------------- | -------------------------------------------------------------------------------------- |
| Em làm bao lâu, một mình hay nhóm?       | Trả lời thật                                                                           |
| Task nào khó nhất?                       | Outbox + soft reservation; migrate money `doublePrecision` → `bigint` trên data có sẵn |
| Lỗi nào từng làm em mất nhiều thời gian? | Race condition promotion `usedCount`; phát hiện qua load test, fix bằng atomic UPDATE  |
| Có test coverage số liệu cụ thể?         | Trả lời thật, đừng bịa; nói rõ ưu tiên cover payment/stock/loyalty                     |
| Sao không deploy live?                   | Chi phí VPS; có sẵn `.env.production.example`, demo deploy được trong 30 phút          |

---

# Phụ lục B — Checklist trước khi present

- [ ] Chạy `npm run demo:reset && npm run demo:seed` trước demo
- [ ] Mở sẵn 4 tab: POS, Public storefront (ẩn danh), Dashboard, Swagger
- [ ] Test SePay webhook xác nhận 1 lần trước khi present
- [ ] Backup video 90s record sẵn demo flow phòng mạng lỗi
- [ ] Screenshot dashboard có data đẹp đưa vào slide phụ
- [ ] Mở sẵn `TREVO_AUDIT.md` ở tab phụ phòng mentor hỏi sâu
- [ ] Test mic + screen share trước 10 phút

---

# Phụ lục C — Gợi ý visual cho mỗi slide (nếu render sang PPT)

| Slide | Visual đề xuất                                               |
| ----- | ------------------------------------------------------------ |
| 1     | Logo Trevo (nếu có) + screenshot dashboard mờ làm background |
| 2     | Ảnh chủ shop / quầy POS thật để có ngữ cảnh                  |
| 3     | Icon cho mỗi nhóm tính năng (lucide-react style)             |
| 4     | Screenshot 6 bước (POS → storefront → SePay → dashboard)     |
| 5     | Sơ đồ kiến trúc (vẽ trên Excalidraw/Mermaid)                 |
| 6     | Sơ đồ outbox + sơ đồ stock reservation timeline              |
| 7     | Screenshot CI pipeline xanh + Prometheus dashboard           |
| 8     | Timeline horizontal + bảng số liệu                           |
| 9     | 2 cột: Hạn chế (đỏ nhạt) — Roadmap (xanh nhạt)               |
| 10    | QR code GitHub + ảnh team                                    |

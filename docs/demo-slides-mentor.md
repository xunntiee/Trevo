# Trevo — Demo Deck cho Mentor (10 slide, ~12 phút)

> **Mục tiêu**: trình bày Trevo một cách súc tích, đủ sâu để mentor phản biện được cả 3 trục: **kỹ thuật**, **sản phẩm/business**, và **quy trình đồ án**. Mỗi slide có: nội dung lên slide (bullet) + speaker note + dự đoán câu mentor có thể hỏi.

---

## Slide 1 — Title / Mở đầu

**Nội dung lên slide**
- **Trevo** — Hệ thống quản lý bán hàng đa-tổ-chức (multi-organization SaaS)
- Một tài khoản → quản lý nhiều cửa hàng độc lập trong cùng một phiên
- Tên trình bày / MSSV / Nhóm / Mentor / Ngày
- Một câu định vị: *"Bán hàng + tồn kho + thanh toán + analytics cho SME Việt Nam, multi-tenant ngay từ ngày đầu."*

**Speaker note (30s)**
> "Em xin phép giới thiệu Trevo — sản phẩm em làm như một mini-ERP cho hộ kinh doanh và SME Việt Nam. Khác biệt là multi-organization ngay từ kiến trúc: một chủ có 3 cửa hàng (trà sữa, thời trang, linh kiện) chỉ cần một tài khoản, mỗi org có data, nhân viên, quyền riêng. Demo hôm nay dài ~12 phút, em đi qua vấn đề → giải pháp → demo → kiến trúc → kết quả → hạn chế."

---

## Slide 2 — Vấn đề & Đối tượng (Business)

**Nội dung lên slide**

Pain point của SME / hộ kinh doanh hiện nay:
- Phần mềm POS hiện hữu (KiotViet, Sapo, Misa…) **tính phí theo cửa hàng** → chủ nhiều shop trả chi phí nhân lên
- Quản lý tồn kho thường **không có "soft reservation"** → đơn online chưa thanh toán cũng trừ kho cứng → oversell hoặc khoá kho oan
- **Phân quyền cứng** theo role có sẵn → không match được mô hình thực (vd: quản lý ca chỉ được xem đơn của ca mình)
- Tích hợp thanh toán SePay/webhook phải tự code, không có sẵn

Đối tượng:
- Chủ chuỗi nhỏ 2-5 cửa hàng cùng quản lý
- Cửa hàng vừa bán tại quầy (POS) vừa nhận đơn online (public storefront)

**Speaker note (60s)**
> "Em chọn bài toán này vì khảo sát thực tế: chủ shop bạn em vận hành 1 quán trà + 1 shop quần áo phải mua 2 license phần mềm khác nhau, data không thông nhau. Thứ hai, em thấy bài 'trừ kho khi nào' rất nhạy cảm — nếu trừ ngay khi tạo đơn online thì khách bỏ giỏ làm kho khoá oan, nếu trừ khi thanh toán thì oversell. Trevo giải bằng 'soft reservation' có expires_at — em sẽ nói lại ở slide kiến trúc."

**Mentor có thể hỏi**
- *"Em đã làm khảo sát bao nhiêu người?"* → trả lời thật: scope đồ án, khảo sát định tính N=X chủ shop, không phải nghiên cứu market đầy đủ; nếu thương mại hoá cần survey rộng hơn.
- *"KiotViet đã có multi-shop rồi mà?"* → đúng, nhưng giá theo branch; định vị Trevo là *open-source / self-host* cho team kỹ thuật + tuỳ biến permission matrix.

---

## Slide 3 — Giải pháp & Tính năng cốt lõi (Business)

**Nội dung lên slide** (chia 4 nhóm, mỗi nhóm 2-3 dòng)

| Nhóm | Tính năng |
|---|---|
| **Bán hàng** | POS có keyboard shortcut, public storefront `/{orgSlug}/order`, đơn nội bộ + đơn online, in hoá đơn |
| **Tồn kho** | Atomic stock decrement, soft reservation cho đơn pending, nhập/xuất/điều chỉnh, lịch sử |
| **Khách hàng & Loyalty** | CRM cơ bản, debt/credit, điểm thưởng + tier (Member/Silver/Gold/Platinum) tự sync |
| **Thanh toán & Tài chính** | SePay QR (POS + public), outbox pattern, dòng tiền (income/expense), dashboard daily metrics |
| **Đa tổ chức & quyền** | Better-auth organization plugin, job-role matrix với scope `all`/`own`, last-owner guard |
| **Tích hợp** | External API key cho B2B, OpenAPI/Swagger, Prometheus metrics, health checks |

**Speaker note (45s)**
> "6 nhóm tính năng. Trục core là Bán hàng + Tồn kho + Thanh toán. Khác biệt em tự hào nhất: (1) loyalty tier tự sync từ đơn paid — không cần admin chỉnh tay, (2) external API key cho phép tích hợp B2B mà không phải share password, (3) job-role matrix có scope all/own — manager xem tất cả đơn, staff chỉ xem đơn mình tạo."

**Mentor có thể hỏi**
- *"Loyalty tier sync bằng cách nào, có race condition không?"* → Atomic conditional UPDATE: `UPDATE customers SET points = points - X WHERE points >= X RETURNING` — chống redeem âm; tier recalculate từ ledger event-sourced.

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
> "Em demo trực tiếp 6 bước này. Nếu có sự cố mạng/webhook, em đã chuẩn bị video backup 90 giây. Quan trọng nhất là bước 4-5: cho mentor thấy lúc đơn ở trạng thái pending thì kho chỉ bị *reserve*, dashboard chưa tính doanh thu; chỉ sau khi SePay webhook xác nhận thành công, kho mới thật sự bị trừ và doanh thu mới được ghi nhận."

**Mentor có thể hỏi**
- *"Nếu webhook xác nhận thanh toán fail thì sao?"* → Outbox pattern: payment confirm chỉ atomic update payment + orders + insert `payment_events`. Side effects (income, loyalty) chạy ở worker với retry độc lập — không mất event dù worker crash.
- *"Backup nếu demo lỗi?"* → có video record + screenshot deck phụ.

---

## Slide 5 — Kiến trúc tổng quan (Tech)

**Nội dung lên slide** (1 sơ đồ đơn giản + bảng stack)

```
[Browser]──HTTPS──┐
                  ├──> [Caddy] ──> [Frontend React/Vite]
                  └──> [Caddy] ──> [Express API]
                                    ├── /api/v1/*      (session, x-organization-id)
                                    ├── /api/external/* (x-api-key)
                                    └── /api/public/*   (org slug)
                                          │
                       ┌──────────────────┼──────────────────┐
                       v                  v                  v
                  [PostgreSQL 15]    [Redis cache]     [BullMQ Workers]
                       │                                     │
                       └── outbox event ──────> payment-events / email / metrics / cleanup
```

| Lớp | Công nghệ |
|---|---|
| Backend | Express + TypeScript, Drizzle ORM, Zod validation, better-auth |
| Frontend | React 19, Vite, TanStack Query, Radix UI, Tailwind v4 |
| Data | PostgreSQL 15 (money = `bigint` VND, JSON = `jsonb`, `unaccent` tiếng Việt) |
| Async | BullMQ trên Redis: email, payment-events, cashflow-sync, metrics-refresh, cleanup |
| Observability | Winston structured log, Prometheus `/metrics`, Sentry (optional), Swagger UI |
| Deploy | Docker Compose + Caddy, GitHub Actions release pipeline |

**Speaker note (60s)**
> "Kiến trúc là modular monolith — em chủ động chưa tách microservice vì scope SME. Điểm cần nhấn: 3 API surface tách hẳn ra route khác nhau, mỗi cái có middleware auth riêng. Multi-tenant bằng `organizationId` foreign key trên mọi domain table, cộng middleware `require-org-context` verify session user thật sự là member của org đó — defense in depth."

**Mentor có thể hỏi**
- *"Sao không microservice?"* → trade-off: monolith deploy đơn giản hơn cho scope SME, tránh distributed transaction. Module boundary đã rõ → khi cần tách thì refactor được.
- *"Multi-tenant kiểu shared DB / shared schema có rò rỉ data không?"* → mọi query bắt buộc filter `organizationId`; middleware `require-org-context` chặn ở entry; có audit log; không dùng RLS nhưng có thể bật sau.

---

## Slide 6 — 4 Điểm kỹ thuật đáng nói (Tech deep-dive)

**Nội dung lên slide** (4 ô)

| # | Pattern | Vấn đề giải quyết |
|---|---|---|
| 1 | **Outbox pattern** cho payment callback | Atomic update payment + order, side effect (income, loyalty) chạy worker → idempotent, retry độc lập, không mất event nếu worker crash |
| 2 | **Soft stock reservation** cho public order | Đơn pending không trừ kho cứng — chỉ INSERT `stock_reservations(expires_at)`. Available = `currentStock - SUM(active reservations)`. Consume khi paid, release khi timeout |
| 3 | **Daily aggregate table** `order_daily_metrics` | Dashboard từ ~26 query xuống ~3-6 query. Refresh async qua BullMQ với jobId dedup |
| 4 | **Atomic conditional UPDATE** cho concurrent state | `UPDATE counter SET used = used + 1 WHERE used < limit RETURNING` — chống race khi 2 user dùng cùng mã giảm giá / redeem điểm cùng lúc |

Phụ lục (bonus nếu còn thời gian):
- Timezone-aware aggregation: `date(col AT TIME ZONE 'Asia/Ho_Chi_Minh')` ở mọi day-bucket
- Vietnamese unaccent search bằng PostgreSQL `unaccent` extension
- Money lưu `bigint` (whole VND) — không float drift

**Speaker note (90s)**
> "Em chọn 4 pattern này vì nó giải bài toán thật chứ không phải show off. Outbox: trước khi áp dụng, nếu worker chết giữa lúc cộng điểm thưởng thì khách mất điểm; sau khi áp dụng, event nằm trong DB, worker restart sẽ retry. Soft reservation: trước đây em trừ kho ngay khi tạo public order → khách thử kéo giỏ rồi bỏ → kho âm/khoá ảo; giờ chỉ reserve có hạn 15 phút. Daily aggregate: dashboard ngày đầu mở mất 2-3s vì 26 query gom doanh thu theo ngày — giờ <300ms."

**Mentor có thể hỏi**
- *"Outbox của em có double-process không?"* → có check `processed_at` + `lockInternalOrderTx` row-update để serialize callback; unique `(provider, providerTransactionId)` chặn duplicate insert.
- *"Reservation expires bằng cách nào?"* → BullMQ scheduled job quét và release; reservation cũng có index `(productId, expiresAt)` để query available stock nhanh.
- *"Daily aggregate có lệch khi insert đơn cũ ngày trước?"* → refresh job rebuild bucket theo `orderDate`; nếu sửa đơn cũ thì queue refresh đúng ngày đó.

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
- *"Test coverage bao nhiêu %?"* → trả lời thật: unit ~X%, ưu tiên cover business-critical (payment, stock, loyalty) thay vì chạy theo % cosmetic.
- *"Có load test thực tế chưa?"* → autocannon smoke test public catalog, output JSON + HTML report; mới ở mức smoke, chưa stress test với 10k concurrent.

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
- *"Em làm một mình hay nhóm?"* → trả lời thật.
- *"Phần nào khó nhất?"* → outbox + soft reservation, vì phải nghĩ lại flow payment đã code sẵn và migrate data không downtime.

---

## Slide 9 — Hạn chế & Roadmap (Trung thực)

**Nội dung lên slide** — *chia 2 cột*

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
- Phase 5: i18n (en/vi) + multi-currency

**Speaker note (45s)**
> "Em chủ động list hạn chế để mentor không phải đào ra. Quan trọng nhất: Trevo là *mini-ERP cho SME bán lẻ*, không claim là Odoo. Nếu mentor hỏi 'thiếu cái gì so với Odoo' em đã có sẵn câu trả lời ở roadmap."

**Mentor có thể hỏi (sharp)**
- *"Vậy giá trị thật của em là gì khi Odoo, ERPNext free và đầy đủ hơn?"* → định vị: (1) UX Việt hoá thật (unaccent search, SePay native, timezone HCM), (2) onboarding 1 ngày thay vì 1 tháng, (3) self-host dễ với Docker, (4) source code đọc được, dev Việt mở rộng dễ.
- *"Tại sao không xài Odoo và customize?"* → đúng là phương án thực dụng cho khách hàng, nhưng đồ án này em muốn show năng lực thiết kế hệ thống, không phải tích hợp.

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

| Câu hỏi | Cách trả lời ngắn |
|---|---|
| Sao chọn Express thay vì NestJS / Fastify? | Express + Drizzle đủ nhẹ, không cần DI container; scope không cần Nest-level cấu trúc; Fastify nhanh hơn nhưng ecosystem better-auth/middleware Express ổn định hơn |
| Tại sao Drizzle thay vì Prisma? | Drizzle gần SQL hơn, type inference tốt với schema phức tạp, migration text-based dễ review trong PR |
| Multi-tenant kiểu shared schema có an toàn không? | Có middleware verify membership; mọi query filter `organizationId`; có thể bật Postgres RLS sau nếu compliance yêu cầu |
| Sao không dùng GraphQL? | Client là 1 frontend duy nhất, không có over-fetch nghiêm trọng; REST + TanStack Query đủ; OpenAPI tự sinh cho external API quan trọng hơn |
| Caching strategy? | Redis cache catalog với prefix-scan invalidation, TTL 5 phút; dashboard cache tại aggregate table |
| Xử lý concurrent payment callback? | Outbox + unique `(provider, providerTransactionId)` + row lock |

### Về sản phẩm/business

| Câu hỏi | Cách trả lời ngắn |
|---|---|
| Khách hàng mục tiêu cụ thể? | Chủ chuỗi 2-5 cửa hàng đa ngành, không đủ budget thuê dev nhưng có người biết tech để self-host |
| Monetization? | Self-host miễn phí (open-source), bản hosted tính theo org thay vì branch (đảo ngược KiotViet) |
| Khác biệt với KiotViet/Sapo/Misa? | Open-source, multi-org native, job-role matrix tuỳ biến, dev-friendly API |
| Thị trường mục tiêu Việt Nam có chấp nhận open-source POS không? | Phần khách thiên tech (cafe specialty, shop online) có; phần SME truyền thống cần partner tích hợp |

### Về quy trình/đồ án

| Câu hỏi | Cách trả lời ngắn |
|---|---|
| Em làm bao lâu, một mình hay nhóm? | Trả lời thật |
| Task nào khó nhất? | Outbox + soft reservation; migrate money `doublePrecision` → `bigint` trên data có sẵn |
| Lỗi nào từng làm em mất nhiều thời gian? | Race condition promotion `usedCount`; phát hiện qua load test, fix bằng atomic UPDATE |
| Có test coverage số liệu cụ thể? | Trả lời thật, đừng bịa; nói rõ ưu tiên cover payment/stock/loyalty |
| Sao không deploy live? | Chi phí VPS; có sẵn `.env.production.example`, demo deploy được trong 30 phút |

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

| Slide | Visual đề xuất |
|---|---|
| 1 | Logo Trevo (nếu có) + screenshot dashboard mờ làm background |
| 2 | Ảnh chủ shop / quầy POS thật để có ngữ cảnh |
| 3 | Icon cho mỗi nhóm tính năng (lucide-react style) |
| 4 | Screenshot 6 bước (POS → storefront → SePay → dashboard) |
| 5 | Sơ đồ kiến trúc (vẽ trên Excalidraw/Mermaid) |
| 6 | Sơ đồ outbox + sơ đồ stock reservation timeline |
| 7 | Screenshot CI pipeline xanh + Prometheus dashboard |
| 8 | Timeline horizontal + bảng số liệu |
| 9 | 2 cột: Hạn chế (đỏ nhạt) — Roadmap (xanh nhạt) |
| 10 | QR code GitHub + ảnh team |

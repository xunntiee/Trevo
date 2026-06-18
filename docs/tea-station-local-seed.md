# Tea Station Local Seed

Mục tiêu: giữ nguyên org slug `tea-station`, reset toàn bộ business data của org về trạng thái sạch, sau đó seed lại một bộ dữ liệu mẫu có tính lặp lại để test local.

## Lệnh cần dùng

Chạy trong `backend`:

```bash
npm run tea:reset
npm run tea:seed
```

`tea:seed` sẽ tự build backend, reset dữ liệu Tea Station, tạo lại team nội bộ seed, suppliers, categories, products, promotions, purchase orders, stock movements, customers, orders, incomes, expenses và dashboard metrics.

## Dữ liệu được seed

- 4 categories
- 28 products của Tea Station
- 5 suppliers
- 5 promotions
- 25 customers
- 54 orders
- 4 purchase orders
- 14 expense records
- 36 income records
- 15 daily metric rows
- 18 payment events

## Team nội bộ được tạo lại

Mật khẩu chung:

```txt
TeaStation123!
```

Tài khoản:

- `tea.sales.lead@trevo.local`
- `tea.sales.floor@trevo.local`
- `tea.warehouse@trevo.local`
- `tea.support@trevo.local`
- `tea.accounting@trevo.local`

## Lưu ý

- Script không xoá org `tea-station`.
- Script giữ lại owner hiện tại của org.
- Script xoá business data và xoá các seeded team users cũ trước khi tạo lại.
- Nếu local DB đang lệch schema, cần chạy đồng bộ schema trước khi seed.

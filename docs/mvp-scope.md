# Phạm vi MVP - Trevo

## Trong phạm vi (P0)

- Xác thực (Auth) + Tổ chức (Organization)
- Phân quyền RBAC (Chủ sở hữu/Thành viên + Quyền sở hữu/Tất cả)
- Sản phẩm + Danh mục
- Giao dịch tồn kho (Bất biến - Immutable)
- Quản lý khách hàng (CRM cơ bản)
- Đơn hàng + Chi tiết đơn hàng + Quy trình trạng thái (Workflow)
- Thu chi (Income/Expense) + Tự động đồng bộ
- Chỉ số Dashboard (KPI)
- Đơn hàng công khai theo orgSlug
- API Key cho API ngoại vi

## Ngoài phạm vi (Tạm hoãn)

- Yêu cầu báo giá (RFQ)
- Hợp đồng
- Điểm danh
- Quản lý tài liệu
- Máy chủ OAuth đầy đủ
- Quản lý sản xuất nâng cao/Định mức nguyên vật liệu (BOM)

## Định nghĩa Hoàn thành (Definition of Done)

1. Có Schema + Migration
2. Có API + Bộ kiểm chứng (Validator)
3. Có Kiểm tra quyền (Permission check)
4. Có Giao diện (UI) cơ bản
5. Có Kiểm thử tích hợp (Integration test) cho luồng chính
6. Có Tài liệu cập nhật

## Phương án cắt giảm nếu trễ tiến độ

Ưu tiên giữ lại:

- Sản phẩm, Kho, Khách hàng, Đơn hàng, Dòng tiền, Dashboard
- Đơn hàng công khai

Có thể trì hoãn:

- API Key ngoại vi
- Một phần các báo cáo dashboard phức tạp

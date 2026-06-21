# Trevo Mini ERP Action Checklist

Tai lieu nay chot lai cac viec nen lam tiep cho Trevo neu muc tieu la:

- bao ve do an thuyet phuc hon
- demo de nguoi ngoai nhin ra chat ERP
- giu Trevo o muc Mini ERP tinh gon cho SME

Day khong phai roadmap kieu doanh nghiep lon. Day la checklist hanh dong uu tien cao, thuc dung, de Trevo di tu "he thong van hanh ban le co DNA ERP" thanh "Mini ERP co xuong song nghiep vu ro rang".

## 1. Phai Lam De Trevo Duoc Cong Nhan La Mini ERP

Neu chi co it thoi gian, day la nhom viec quan trong nhat. Lam xong nhom nay, Trevo se "ra ERP" nhanh nhat.

### 1.1. Chuan hoa vong doi chung tu ban hang

Can tach ro hon luong:

- Bao gia
- Don ban
- Hoa don
- Thu tien

Can lam:

- bo sung buoc `quotation` truoc khi thanh `sales_order`
- cho phep xac nhan bao gia thanh don ban
- hien trang thai chung tu ro rang tren danh sach va chi tiet
- lien ket don ban voi hoa don va thanh toan

Tai sao quan trong:
ERP khong duoc nhin qua so page, ma duoc nhin qua vong doi chung tu. Khong co lop nay, Trevo van de bi xem la app ban hang nang cao.

### 1.2. Chuan hoa luong mua hang

Can lam ro hon luong:

- Don mua
- Dat hang
- Nhan hang
- Ghi nhan chi phi / cong no nha cung cap
- Thanh toan

Can lam:

- mo rong status `purchase_order`
- cho phep danh dau da dat hang
- cho phep nhan mot phan hoac nhan du
- cap nhat ton kho theo so luong da nhan
- lien ket PO voi chi phi, bill, payable

Tai sao quan trong:
Neu mua hang chi dung lai o "tao PO roi nhap kho", he thong van mang cam giac van hanh. ERP can cho thay duoc logic mua vao anh huong den kho va tai chinh the nao.

### 1.3. Bo sung lop tai chinh toi thieu

Trevo chua can full accounting, nhung phai co finance-lite.

Can co toi thieu:

- `accounts receivable`
- `accounts payable`
- `due date`
- `partial payment`
- `overdue`
- `invoice status`
- `bill status`

Can lam:

- bo sung metadata hoa don / bill
- tinh so tien da thu, con phai thu, con phai tra
- hien duoc khoan den han va qua han
- dua thong tin AR/AP vao dashboard va cashflow

Tai sao quan trong:
Cashflow chi tra loi "co tien vao, co tien ra". ERP phai tra loi them "tien nay gan voi chung tu nao, ai con no minh, minh con no ai".

### 1.4. Lam ton kho theo vi tri / chi nhanh / kho

Can bo sung mot chieu khong gian cho ton kho.

Can lam:

- them `stock location` hoac `warehouse` o muc don gian
- luu `stock transaction` theo tung vi tri
- theo doi ton theo tung kho / chi nhanh
- cho phep chon vi tri khi nhap kho, xuat kho, dieu chinh kho

Tai sao quan trong:
`currentStock` tong hop la du cho shop app, nhung khong du cho Mini ERP. ERP toi thieu phai tra loi duoc hang dang nam o dau.

### 1.5. Doi phan quyen tu CRUD sang hanh dong nghiep vu

Hien tai nen tien tiep tu quyen kieu:

- view
- create
- edit
- delete

Sang quyen kieu:

- xac nhan bao gia
- xac nhan don mua
- nhan hang
- dieu chinh kho
- ghi nhan thanh toan
- dong cong no
- huy hoac hoan chung tu

Tai sao quan trong:
Day la dau hieu cua mot he thong van hanh nghiem tuc. Quy trinh ERP manh o "ai duoc phe duyet gi", khong chi o "ai sua duoc ban ghi nao".

### 1.6. Nang dashboard thanh man hinh dieu hanh

Dashboard khong nen chi dung de xem doanh thu va bieu do.

Can them:

- bao gia chua chot
- don ban chua thu tien
- PO chua nhan du hang
- khoan phai thu qua han
- khoan phai tra den han
- san pham sap thieu theo tung kho / chi nhanh

Tai sao quan trong:
ERP sinh ra de dieu hanh. Dashboard ERP tot phai chi ra viec nao dang cho xu ly, lech o dau, rui ro nam o dau.

## 2. Nen Lam De Demo Trong Ra Chat ERP Hon

Day la nhom viec khong "core backbone" bang phan tren, nhung rat co gia tri khi demo, thuyet trinh, hoac de nguoi khac nhin vao thay Trevo co tu duy ERP.

### 2.1. Chuan hoa ten module va ngon ngu san pham

Nen uu tien cach dat ten theo huong:

- Sales
- Procurement
- Inventory
- Finance
- Reports
- Organization

Thay vi chi hien thi theo kieu:

- san pham
- don hang
- dong tien
- khach hang

Ly do:
Cung mot he thong, cach dat ten va nhom menu anh huong rat manh den cam nhan "day la ERP hay chi la shop software".

### 2.2. Chuan hoa ma chung tu va trang thai

Can lam:

- `SO`, `PO`, `INV`, `PAY`, `GRN` hoac ten tuong duong
- tien to theo to chuc / chi nhanh neu can
- status ro nghia va thong nhat giua cac phan he

Ly do:
Day la chi tiet nho nhung rat "ra dang doanh nghiep", giup Trevo giong he thong duoc van hanh that chu khong phai demo app.

### 2.3. Lam ro truy vet giua cac chung tu

Moi chung tu quan trong nen cho thay:

- chung tu goc
- ton kho bi anh huong the nao
- da phat sinh thu / chi hay chua
- lien ket sang invoice, payment, receipt, bill

Ly do:
ERP manh o kha nang "lan theo 1 giao dich tu dau den cuoi". Day la diem khac biet lon giua he thong ERP va danh sach tinh nang roi rac.

### 2.4. Ky luat hon o du lieu chu

Nen bo sung dan:

- `payment terms`
- `customer type`
- `supplier type`
- `default location`
- `tax` hoac `tax-lite metadata`
- prefix chung tu

Neu can sau hon nua:

- `unit of measure`

Ly do:
Master data khong hao nhoang, nhung no la phan lam he thong "chac tay" va it gay cam giac lam app theo tinh nang.

## 3. Lam Sau Neu Con Thoi Gian

Day la nhom co gia tri, nhung co the de sau khi 6 muc cot loi da on.

- cong no theo tung khach hang / nha cung cap chi tiet hon
- bao cao bien loi nhuan gop don gian
- dieu chuyen kho giua cac chi nhanh
- bill / invoice print layout chinh quy hon
- canh bao ton kho toi thieu
- API va webhook ro hon cho invoice, payment, order events
- demo flow hoan chinh tu public ordering den don ban va thanh toan

## 4. Chua Can Lam Bay Gio

Neu dang muon giu Trevo tinh gon va bao ve do an dep, khong nen lao vao cac huong nay qua som:

- payroll
- HRM chuyen sau
- manufacturing / MRP
- maintenance
- asset management
- full accounting / general ledger
- BI doanh nghiep lon
- supply chain planning phuc tap

Ly do:
Nhung phan nay se lam Trevo nang, loang, mat tap trung, va khong tang "ERP identity" nhanh bang viec lam chac 6 lop cot loi.

## 5. Checklist Uu Tien Thuc Te

Neu can mot danh sach rat thang de bat tay vao lam, thi uu tien theo thu tu nay:

1. Tach `bao gia -> don ban`
2. Mo rong `don mua -> nhan hang`
3. Them `invoice / bill / AR / AP` toi thieu
4. Them ton kho theo `location / branch`
5. Doi phan quyen sang hanh dong nghiep vu
6. Nang dashboard thanh man hinh canh bao va dieu hanh
7. Chuan hoa ten module va ma chung tu
8. Lam ro lien ket giua chung tu, kho, thanh toan, cong no

## 6. Cach Noi Ve Trevo Sau Khi Lam Xong Nhom Nay

Khi do, Trevo co the duoc gioi thieu gon gon theo cach nay:

"Trevo la mot Mini ERP tinh gon danh cho ho kinh doanh va doanh nghiep nho, tap trung ket noi xuyen suot cac nghiep vu cot loi gom bao gia, ban hang, mua hang, ton kho, thanh toan, cong no va bao cao dieu hanh tren mot nen tang thong nhat."

Do la luc nguoi ngoai nhin vao se thay Trevo co tinh ERP that su, thay vi chi la mot he thong ban hang duoc mo rong them.

# Danh Muc Tu Viet Tat Va Thuat Ngu Trevo

Tai lieu nay tong hop cac tu viet tat va thuat ngu nen dung cho Trevo o pham vi hien tai. Danh sach uu tien cac khai niem dang xuat hien trong source code, README, tai lieu demo va cac tai lieu dinh huong Mini ERP moi nhat.

| STT | Tu viet tat / Thuat ngu | Thuat ngu day du bang tieng Anh | Giai nghia sang tieng Viet |
| --- | --- | --- | --- |
| 1 | ERP | Enterprise Resource Planning | He thong hoach dinh nguon luc doanh nghiep. Trong boi canh Trevo, day la diem tham chieu de dinh vi san pham theo huong Mini ERP tinh gon. |
| 2 | Mini ERP | Mini Enterprise Resource Planning System | Cach goi mot he thong ERP rut gon, chi giu lai cac nghiep vu cot loi phu hop voi doanh nghiep nho. Day la dinh huong hien tai cua Trevo. |
| 3 | SME | Small and Medium-sized Enterprises | Doanh nghiep nho va vua. Trevo huong toi nhom SME nho va ho kinh doanh can so hoa van hanh co ban. |
| 4 | Odoo | Odoo | Ten rieng cua mot nen tang ERP ma nguon mo pho bien, thuong duoc dung de so sanh khi mo ta boi canh nghien cuu cua Trevo. |
| 5 | POS | Point of Sale | Diem ban hang hoac man hinh ban hang tai quay, noi nhan vien tao don noi bo nhanh bang giao dien va phim tat. |
| 6 | SaaS | Software as a Service | Mo hinh phan phoi phan mem qua nen tang dam may; nguoi dung truy cap he thong nhu mot dich vu. |
| 7 | Multi-organization | Multi-organization Architecture | Mo hinh mot tai khoan co the quan ly nhieu to chuc hoac cua hang doc lap trong cung mot he thong, nhung du lieu van tach rieng. |
| 8 | Multi-tenant | Multi-tenant Architecture | Kien truc mot ban cai dat phuc vu nhieu khach hang hoac to chuc khac nhau. Trong Trevo, khai niem nay gan voi viec dung chung he thong nhung tach biet du lieu theo `organizationId`. |
| 9 | Data Isolation | Data Isolation | Co lap du lieu giua cac to chuc de dam bao nguoi dung cua org nay khong truy cap du lieu cua org khac. |
| 10 | SKU | Stock Keeping Unit | Ma dinh danh hang hoa hoac bien the san pham de quan ly ton kho va tra cuu nhanh. |
| 11 | API | Application Programming Interface | Giao dien lap trinh ung dung, cho phep he thong khac ket noi va trao doi du lieu voi Trevo. |
| 12 | UML | Unified Modeling Language | Ngon ngu mo hinh hoa thong nhat, dung de ve use case, class diagram va cac so do phan tich he thong. |
| 13 | CRM | Customer Relationship Management | Quan ly quan he khach hang. Trong Trevo hien tai, muc nay o muc co ban: luu thong tin, lich su mua hang, loyalty va phan cong phu trach. |
| 14 | KPI | Key Performance Indicator | Chi so danh gia hieu suat van hanh nhu doanh thu, so don hang, gia tri don hang trung binh hoac muc ton kho can chu y. |
| 15 | Real-time | Real-time Processing | Xu ly va cap nhat du lieu gan nhu ngay lap tuc sau khi co giao dich hoac su kien he thong. |
| 16 | UI | User Interface | Giao dien nguoi dung, bao gom cac man hinh ma chu shop, nhan vien hoac khach hang thao tac. |
| 17 | ORM | Object-Relational Mapping | Ky thuat anh xa du lieu trong co so du lieu quan he sang doi tuong lap trinh; Trevo dang dung Drizzle ORM. |
| 18 | JSONB | Binary JSON | Kieu du lieu JSON luu duoi dang nhi phan trong PostgreSQL, phu hop cho cac truong cau truc linh hoat. |
| 19 | E2E | End-to-End Testing | Kiem thu toan bo luong nghiep vu tu dau den cuoi de xac nhan cac man hinh va API hoat dong dung khi ghep lai. |
| 20 | RBAC | Role-Based Access Control | Co che phan quyen theo vai tro. Trong Trevo, nguoi dung duoc cap quyen theo nhom chuc danh va pham vi thao tac. |
| 21 | B2B | Business to Business | Mo hinh ket noi giua doanh nghiep voi doanh nghiep, thuong ap dung cho external API key va tich hop doi tac. |
| 22 | QR | Quick Response Code | Ma QR dung trong quy trinh thanh toan SePay de khach quet va chuyen khoan nhanh. |
| 23 | CRUD | Create, Read, Update, Delete | Bon thao tac co ban cua mot module quan ly du lieu: tao, xem, cap nhat va xoa. |
| 24 | DB | Database | Co so du lieu, noi luu tru toan bo du lieu nghiep vu va xac thuc cua he thong. |
| 25 | VPS | Virtual Private Server | May chu ao rieng, thuong duoc dung de tu trien khai Trevo theo mo hinh Docker Compose. |
| 26 | PO | Purchase Order | Don mua hang. Trong Trevo, day la chung tu co ban cua phan he mua hang, gan voi nha cung cap, nhan hang va cap nhat ton kho. |
| 27 | AR | Accounts Receivable | Cong no phai thu. Trong Trevo hien tai, nghiep vu nay da xuat hien o muc finance-lite de theo doi so tien khach hang con no, ngay den han va trang thai thanh toan. |
| 28 | AP | Accounts Payable | Cong no phai tra. Trong Trevo hien tai, nghiep vu nay da xuat hien o muc finance-lite de theo doi khoan phai tra cho nha cung cap theo PO va chi phi nhap hang. |
| 29 | Dashboard | Operations Dashboard / Management Dashboard | Man hinh tong hop chi so va canh bao van hanh, giup nguoi quan ly theo doi doanh thu, don hang, ton kho, dong tien va cac muc can chu y. |
| 30 | Webhook | Webhook Callback | Co che de he thong ngoai chu dong gui su kien ve Trevo. Trong Trevo, webhook duoc dung trong luong thanh toan SePay de cap nhat trang thai giao dich. |
| 31 | CSV | Comma-Separated Values | Dinh dang tep du lieu dang bang, duoc Trevo ho tro xuat ra de tong hop, doi soat hoac xu ly ngoai he thong. |
| 32 | Loyalty | Customer Loyalty Program | Co che tich diem, xep hang va doi diem cho khach hang. Trong Trevo, loyalty la thanh phan mo rong cua lop CRM co ban. |

## Ghi Chu Pham Vi

- Trevo hien da co `AR` va `AP` o muc finance-lite, vi vay hai thuat ngu nay nen duoc phep xuat hien trong bao cao neu ban mo ta dung pham vi hien tai cua he thong.
- Co the su dung `PO` khi mo ta phan he mua hang vi Trevo da co module `purchase order` va luong nhan hang.
- Chua nen uu tien `SO` (Sales Order) neu ban muon mo ta dung trang thai san pham hien tai, vi Trevo chua tach ro vong doi `quotation -> sales order` nhu ERP day du.
- Khong uu tien `HRM`, `FIFO`, `LIFO`, `MRP`, `BOM` neu bao cao cua ban chi mo ta dung pham vi san pham da co. Cac thuat ngu nay co the xuat hien trong phan tham khao ERP rong hon, nhung khong phan anh dung trang thai Trevo hien tai.
- Neu can mot ban de chen thang vao do an theo dinh dang Word, co the doi tieu de bang thanh `Danh muc cac tu viet tat` va giu nguyen noi dung bang tren.

## Goi Y Cach Dung Trong Bao Cao

- Neu viet theo huong san pham, nen uu tien cac thuat ngu: `Mini ERP`, `SME`, `POS`, `CRM`, `PO`, `AR`, `AP`, `Dashboard`.
- Neu viet theo huong ky thuat, nen uu tien them: `API`, `RBAC`, `JSONB`, `ORM`, `Webhook`, `Multi-organization`, `Data Isolation`.
- Neu can giu van phong hoc thuat nhung van sat codebase, nen tranh mo ta Trevo nhu mot ERP day du; hay goi dung la `Mini ERP tinh gon` hoac `he thong quan ly van hanh theo huong Mini ERP`.

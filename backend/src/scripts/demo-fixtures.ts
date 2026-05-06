export const demoOrganization = {
  id: "trevo-demo-org",
  name: "Trevo Demo Store",
  slug: "trevo-demo",
};

export const demoAccounts = {
  owner: {
    name: "Trevo Owner",
    email: "owner.demo@trevo.local",
    password: "TrevoDemo123!",
    memberId: "trevo-demo-owner-member",
  },
  member: {
    name: "Trevo Staff",
    email: "staff.demo@trevo.local",
    password: "TrevoDemo123!",
    memberId: "trevo-demo-staff-member",
  },
};

export const demoApiKey = {
  id: "trevo-demo-api-key",
  name: "Landing Page Demo Integration",
  rawKey: "trv_demo_landing_primary_2026",
  allowedOrigins: ["http://localhost:3000", "http://localhost:5173"],
};

export const demoRootCategory = {
  id: "trevo-demo-cat-root",
  name: "Thiet bi ban hang",
  description: "Danh muc goc cho bo du lieu demo",
};

export const demoCategories = [
  {
    id: "trevo-demo-cat-pos",
    name: "POS va thanh toan",
    description: "Thiet bi POS va ngan ke",
    parentCategoryId: demoRootCategory.id,
  },
  {
    id: "trevo-demo-cat-scan",
    name: "Quet ma va in an",
    description: "May quet va may in hoa don",
    parentCategoryId: demoRootCategory.id,
  },
  {
    id: "trevo-demo-cat-supply",
    name: "Vat tu tieu hao",
    description: "Giay va tem nhan",
    parentCategoryId: demoRootCategory.id,
  },
] as const;

export const demoProducts = [
  {
    id: "trevo-demo-prod-pos",
    categoryId: "trevo-demo-cat-pos",
    name: "May POS cam tay Sunmi V2",
    sku: "TREVO-POS-001",
    salePrice: 6_950_000,
    costPrice: 5_400_000,
    unit: "cai",
    initialStock: 12,
  },
  {
    id: "trevo-demo-prod-printer",
    categoryId: "trevo-demo-cat-scan",
    name: "May in hoa don XPrinter XP-Q80",
    sku: "TREVO-PRINT-001",
    salePrice: 2_890_000,
    costPrice: 2_100_000,
    unit: "cai",
    initialStock: 18,
  },
  {
    id: "trevo-demo-prod-scanner",
    categoryId: "trevo-demo-cat-scan",
    name: "May quet ma vach Zebra LS2208",
    sku: "TREVO-SCAN-001",
    salePrice: 2_490_000,
    costPrice: 1_850_000,
    unit: "cai",
    initialStock: 25,
  },
  {
    id: "trevo-demo-prod-drawer",
    categoryId: "trevo-demo-cat-pos",
    name: "Ket tien mini RJ11 5 ngan",
    sku: "TREVO-DRAWER-001",
    salePrice: 1_590_000,
    costPrice: 1_120_000,
    unit: "cai",
    initialStock: 14,
  },
  {
    id: "trevo-demo-prod-paper",
    categoryId: "trevo-demo-cat-supply",
    name: "Giay in hoa don K80",
    sku: "TREVO-PAPER-001",
    salePrice: 22_000,
    costPrice: 15_000,
    unit: "cuon",
    initialStock: 200,
  },
  {
    id: "trevo-demo-prod-label",
    categoryId: "trevo-demo-cat-supply",
    name: "Tem nhan nhiet 50x30",
    sku: "TREVO-LABEL-001",
    salePrice: 68_000,
    costPrice: 45_000,
    unit: "cuon",
    initialStock: 120,
  },
] as const;

export const demoCustomers = [
  {
    id: "trevo-demo-customer-tea",
    name: "Cua hang Tra Moc",
    phone: "0901234567",
    email: "tramoc@example.com",
    address: "12 Nguyen Dinh Chieu, Quan 3, TP.HCM",
    notes: "Khach hang uu tien demo POS va may in",
    assignee: "member",
  },
  {
    id: "trevo-demo-customer-pharmacy",
    name: "Nha thuoc An Khang",
    phone: "0902345678",
    email: "ankhang@example.com",
    address: "58 Tran Hung Dao, Quan 1, TP.HCM",
    notes: "Theo doi don hang va cong no",
    assignee: "owner",
  },
  {
    id: "trevo-demo-customer-mart",
    name: "Mini Mart Pho Xanh",
    phone: "0903456789",
    email: "phoxanh@example.com",
    address: "03 Le Van Sy, Quan Phu Nhuan, TP.HCM",
    notes: "Quan tam vat tu tieu hao va barcode",
    assignee: "member",
  },
] as const;

export const demoOrders = [
  {
    id: "trevo-demo-order-001",
    orderNumber: "ORD-2026-001",
    customerId: "trevo-demo-customer-tea",
    assignedTo: "member",
    createdBy: "member",
    isPublicOrder: false,
    paymentMethod: "bank_transfer",
    status: "completed",
    paymentStatus: "paid",
    shippingStatus: "completed",
    discountAmount: 180_000,
    shippingFee: 0,
    notes: "Lap dat tai cua hang trong gio hanh chinh",
    deliveryInfo: {
      source: "internal_pos",
      recipientName: "Chi Huong",
      recipientPhone: "0901234567",
      recipientAddress: "12 Nguyen Dinh Chieu, Quan 3, TP.HCM",
      expectedDeliveryAt: "2026-05-05T15:00:00+07:00",
    },
    items: [
      {
        productId: "trevo-demo-prod-printer",
        productName: "May in hoa don XPrinter XP-Q80",
        quantity: 1,
        unitPrice: 2_890_000,
      },
      {
        productId: "trevo-demo-prod-scanner",
        productName: "May quet ma vach Zebra LS2208",
        quantity: 1,
        unitPrice: 2_490_000,
      },
    ],
    createdAt: "2026-05-05T09:30:00+07:00",
  },
  {
    id: "trevo-demo-order-002",
    orderNumber: "ORD-2026-002",
    customerId: "trevo-demo-customer-pharmacy",
    assignedTo: "owner",
    createdBy: "owner",
    isPublicOrder: false,
    paymentMethod: "cash",
    status: "pending",
    paymentStatus: "pending",
    shippingStatus: "pending",
    discountAmount: 0,
    shippingFee: 50_000,
    notes: "Cho xac nhan lich giao va xuat hoa don",
    deliveryInfo: {
      source: "internal_pos",
      recipientName: "Anh Thanh",
      recipientPhone: "0902345678",
      recipientAddress: "58 Tran Hung Dao, Quan 1, TP.HCM",
      expectedDeliveryAt: "2026-05-07T10:00:00+07:00",
    },
    items: [
      {
        productId: "trevo-demo-prod-pos",
        productName: "May POS cam tay Sunmi V2",
        quantity: 1,
        unitPrice: 6_950_000,
      },
      {
        productId: "trevo-demo-prod-drawer",
        productName: "Ket tien mini RJ11 5 ngan",
        quantity: 1,
        unitPrice: 1_590_000,
      },
    ],
    createdAt: "2026-05-06T10:20:00+07:00",
  },
  {
    id: "trevo-demo-order-003",
    orderNumber: "ORD-2026-003",
    customerId: "trevo-demo-customer-mart",
    assignedTo: "member",
    createdBy: "member",
    isPublicOrder: false,
    paymentMethod: "gateway",
    status: "confirmed",
    paymentStatus: "paid",
    shippingStatus: "pending",
    discountAmount: 0,
    shippingFee: 30_000,
    notes: "Khach yeu cau dong goi theo combo",
    deliveryInfo: {
      source: "internal_pos",
      recipientName: "Chi Mai",
      recipientPhone: "0903456789",
      recipientAddress: "03 Le Van Sy, Quan Phu Nhuan, TP.HCM",
      expectedDeliveryAt: "2026-05-07T15:30:00+07:00",
    },
    items: [
      {
        productId: "trevo-demo-prod-paper",
        productName: "Giay in hoa don K80",
        quantity: 10,
        unitPrice: 22_000,
      },
      {
        productId: "trevo-demo-prod-label",
        productName: "Tem nhan nhiet 50x30",
        quantity: 3,
        unitPrice: 68_000,
      },
    ],
    createdAt: "2026-05-06T14:00:00+07:00",
  },
  {
    id: "trevo-demo-order-004",
    orderNumber: "PO-202605060001",
    customerId: null,
    assignedTo: null,
    createdBy: null,
    isPublicOrder: true,
    paymentMethod: "public",
    status: "pending",
    paymentStatus: "pending",
    shippingStatus: "pending",
    discountAmount: 0,
    shippingFee: 0,
    notes: "Don demo tu landing page cong khai",
    deliveryInfo: {
      customerName: "Le Thi Vy",
      customerPhone: "0904567890",
      customerAddress: "88 Cach Mang Thang 8, Quan 10, TP.HCM",
    },
    items: [
      {
        productId: "trevo-demo-prod-paper",
        productName: "Giay in hoa don K80",
        quantity: 2,
        unitPrice: 22_000,
      },
      {
        productId: "trevo-demo-prod-label",
        productName: "Tem nhan nhiet 50x30",
        quantity: 1,
        unitPrice: 68_000,
      },
    ],
    createdAt: "2026-05-06T15:30:00+07:00",
  },
] as const;

export function demoDate(value: string) {
  return new Date(value);
}

export function resolveOrderTotal(order: (typeof demoOrders)[number]) {
  const subtotal = order.items.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0
  );
  return {
    subtotal,
    total: subtotal - order.discountAmount + order.shippingFee,
  };
}

/**
 * NEXIS demo data seeder.
 *
 * Idempotent script that enriches the NEXIS organisation with realistic
 * demo data for thesis presentation:
 *   - Tops up products to ~30 items
 *   - Creates 10+ Vietnamese customers
 *   - Spreads 50 orders across the last 30 days with varied statuses
 *   - Auto-generates incomes for paid orders and stock transactions for shipped orders
 *
 * Usage:
 *   npm run build && node dist/scripts/seed-nexis-demo.js
 */
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { closeDb, db } from "../db";
import {
  categories,
  customers,
  incomes,
  member,
  orderItems,
  orders,
  organization,
  products,
} from "../db/schema";
import { createStockTransactionTx } from "../modules/stock/stock.shared";

// ============ CONFIG ============
const NEXIS_ORG_ID = "y2M2SlHIeYPtXBq0NVcHwHnuNn0C0pPD";
const TARGET_PRODUCT_COUNT = 30;
const TARGET_CUSTOMER_COUNT = 10;
const TARGET_ORDER_COUNT = 50;
const ORDER_DAYS_SPAN = 30;

// ============ PRODUCT TEMPLATES ============
type ProductSeed = {
  name: string;
  sku: string;
  brand: string;
  unit: string;
  salePrice: number;
  costPrice: number;
  imageUrl: string;
  initialStock: number;
  categorySlot: "ic" | "passive" | "semi" | "connector";
};

const PRODUCT_TEMPLATES: ProductSeed[] = [
  { name: "Vi dieu khien PIC16F877A", sku: "NEXIS-PIC-877A", brand: "Microchip", unit: "cai", salePrice: 95000, costPrice: 62000, imageUrl: "https://cdn-reichelt.de/bilder/web/xxl_ws/A300/PIC16F877A-IP.png", initialStock: 80, categorySlot: "ic" },
  { name: "Vi dieu khien ATmega328P", sku: "NEXIS-ATMEGA-328P", brand: "Atmel", unit: "cai", salePrice: 85000, costPrice: 55000, imageUrl: "https://cdn-reichelt.de/bilder/web/xxl_ws/A300/ATMEGA328P-PU.png", initialStock: 100, categorySlot: "ic" },
  { name: "Op-Amp LM358 DIP-8", sku: "NEXIS-OPAMP-LM358", brand: "Texas Instruments", unit: "cai", salePrice: 5000, costPrice: 2800, imageUrl: "https://cdn-reichelt.de/bilder/web/xxl_ws/A300/LM358N.png", initialStock: 500, categorySlot: "ic" },
  { name: "Op-Amp NE5532 DIP-8", sku: "NEXIS-OPAMP-NE5532", brand: "Texas Instruments", unit: "cai", salePrice: 12000, costPrice: 7500, imageUrl: "https://cdn-reichelt.de/bilder/web/xxl_ws/A300/NE5532P.png", initialStock: 200, categorySlot: "ic" },
  { name: "Cam bien nhiet do DS18B20", sku: "NEXIS-SENS-DS18B20", brand: "Maxim", unit: "cai", salePrice: 25000, costPrice: 14000, imageUrl: "https://cdn-reichelt.de/bilder/web/xxl_ws/A300/DS18B20.png", initialStock: 150, categorySlot: "ic" },

  { name: "Tu hoa 470uF 25V", sku: "NEXIS-CAP-470U-25V", brand: "Rubycon", unit: "cai", salePrice: 1500, costPrice: 800, imageUrl: "https://cdn-reichelt.de/bilder/web/xxl_ws/E910/RAD_FK_470U_25V.png", initialStock: 1000, categorySlot: "passive" },
  { name: "Tu gom 100nF 50V", sku: "NEXIS-CAP-100N-50V", brand: "Murata", unit: "cai", salePrice: 500, costPrice: 250, imageUrl: "https://cdn-reichelt.de/bilder/web/xxl_ws/E910/KERKO_100N.png", initialStock: 2000, categorySlot: "passive" },
  { name: "Bien tro 10K linear", sku: "NEXIS-POT-10K", brand: "Bourns", unit: "cai", salePrice: 18000, costPrice: 11000, imageUrl: "https://cdn-reichelt.de/bilder/web/xxl_ws/A300/POTI_3296W_10K.png", initialStock: 200, categorySlot: "passive" },
  { name: "Cuon cam 100uH", sku: "NEXIS-IND-100U", brand: "Bourns", unit: "cai", salePrice: 4500, costPrice: 2700, imageUrl: "https://cdn-reichelt.de/bilder/web/xxl_ws/A300/L_RFC_100U.png", initialStock: 300, categorySlot: "passive" },

  { name: "Transistor 2N2222 NPN", sku: "NEXIS-TRANS-2N2222", brand: "ON Semi", unit: "cai", salePrice: 3500, costPrice: 1800, imageUrl: "https://cdn-reichelt.de/bilder/web/xxl_ws/A300/2N2222A.png", initialStock: 500, categorySlot: "semi" },
  { name: "Transistor BC547 NPN", sku: "NEXIS-TRANS-BC547", brand: "Fairchild", unit: "cai", salePrice: 1800, costPrice: 950, imageUrl: "https://cdn-reichelt.de/bilder/web/xxl_ws/A300/BC547B.png", initialStock: 800, categorySlot: "semi" },
  { name: "Diode 1N4007 1A 1000V", sku: "NEXIS-DIODE-1N4007", brand: "Vishay", unit: "cai", salePrice: 800, costPrice: 400, imageUrl: "https://cdn-reichelt.de/bilder/web/xxl_ws/A300/1N4007.png", initialStock: 1500, categorySlot: "semi" },
  { name: "LED RGB 5mm cathode chung", sku: "NEXIS-LED-RGB5", brand: "Kingbright", unit: "cai", salePrice: 4000, costPrice: 2200, imageUrl: "https://cdn-reichelt.de/bilder/web/xxl_ws/A300/LED_RGB_5MM.png", initialStock: 400, categorySlot: "semi" },

  { name: "Jack DC 5.5x2.1mm cai", sku: "NEXIS-CONN-DCJACK", brand: "CUI", unit: "cai", salePrice: 4500, costPrice: 2500, imageUrl: "https://cdn-reichelt.de/bilder/web/xxl_ws/A300/DC_JACK_5521.png", initialStock: 300, categorySlot: "connector" },
];

// ============ CUSTOMER TEMPLATES ============
const CUSTOMER_TEMPLATES = [
  { name: "Cong ty TNHH Dien tu Minh Anh", phone: "0901111222", email: "minhanh.electronics@example.com", address: "12 Cach Mang Thang 8, Quan 3, TP.HCM", type: "wholesale" },
  { name: "Xuong san xuat IoT Bach Khoa", phone: "0902222333", email: "iot.bk@example.com", address: "268 Ly Thuong Kiet, Quan 10, TP.HCM", type: "company" },
  { name: "Lab Vi Dieu Khien DHQG", phone: "0903333444", email: "lab.vdk@example.com", address: "Linh Trung, TP. Thu Duc, TP.HCM", type: "company" },
  { name: "Cua hang Linh Kien Nha Trang", phone: "0904444555", email: "linhkien.nt@example.com", address: "45 Tran Phu, TP. Nha Trang", type: "retail" },
  { name: "Trung tam Bao Hanh Sao Mai", phone: "0905555666", email: "saomai.bh@example.com", address: "78 Le Loi, Quan 1, TP.HCM", type: "company" },
  { name: "DIY Maker Hub Da Nang", phone: "0906666777", email: "makerhub.dn@example.com", address: "112 Nguyen Van Linh, Da Nang", type: "retail" },
  { name: "Cong ty Tu Dong Hoa Tan Phat", phone: "0907777888", email: "tanphat.auto@example.com", address: "23 KCN Tan Binh, TP.HCM", type: "wholesale" },
  { name: "Phong Lab Robotics Quoc Te", phone: "0908888999", email: "robotics.lab@example.com", address: "5 Vo Van Ngan, Thu Duc, TP.HCM", type: "company" },
  { name: "Hieu Sach Dien Tu Ha Noi", phone: "0909999000", email: "dientu.hn@example.com", address: "256 Hai Ba Trung, Hoan Kiem, Ha Noi", type: "retail" },
  { name: "Khach le Nguyen Van Hung", phone: "0911222333", email: "hung.nguyen@example.com", address: "88 Bui Vien, Quan 1, TP.HCM", type: "retail" },
];

// ============ HELPERS ============
function randomBetween(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickRandomMany<T>(arr: readonly T[], count: number): T[] {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

function daysAgo(days: number) {
  const d = new Date();
  d.setHours(randomBetween(8, 18), randomBetween(0, 59), 0, 0);
  d.setDate(d.getDate() - days);
  return d;
}

type SeedRow<T> = { id: string } & T;

// ============ SEEDERS ============
async function ensureProducts(ownerUserId: string) {
  const existing = await db.query.products.findMany({
    where: eq(products.organizationId, NEXIS_ORG_ID),
    columns: { id: true, sku: true },
  });

  const existingSkus = new Set(existing.map((p) => p.sku ?? ""));
  const toAdd = PRODUCT_TEMPLATES.filter((p) => !existingSkus.has(p.sku));

  if (existing.length >= TARGET_PRODUCT_COUNT || toAdd.length === 0) {
    console.log(`[products] Already ${existing.length} products. Skipping.`);
    return existing;
  }

  // Find or create category for each slot
  const allCategories = await db.query.categories.findMany({
    where: eq(categories.organizationId, NEXIS_ORG_ID),
  });

  const ensureCategory = async (slotName: string, displayName: string) => {
    const found = allCategories.find((c) => c.name === displayName);
    if (found) return found.id;
    const id = `nexis-cat-${slotName}-${randomUUID().slice(0, 8)}`;
    const now = new Date();
    await db.insert(categories).values({
      id,
      organizationId: NEXIS_ORG_ID,
      name: displayName,
      description: `Danh muc ${displayName}`,
      parentCategoryId: null,
      createdBy: ownerUserId,
      createdAt: now,
      updatedAt: now,
    });
    return id;
  };

  const categoryMap = {
    ic: await ensureCategory("ic", "Vi dieu khien & IC"),
    passive: await ensureCategory("passive", "Linh kien thu dong"),
    semi: await ensureCategory("semi", "Ban dan & Diode"),
    connector: await ensureCategory("connector", "Connector & Phu kien"),
  };

  const nowBase = new Date();
  nowBase.setDate(nowBase.getDate() - 30);

  const newProducts = toAdd.map((p, idx) => ({
    id: `nexis-prod-${randomUUID().slice(0, 12)}`,
    organizationId: NEXIS_ORG_ID,
    categoryId: categoryMap[p.categorySlot],
    name: p.name,
    sku: p.sku,
    barcode: null,
    brand: p.brand,
    salePrice: p.salePrice,
    listPrice: p.salePrice,
    currentSellingPrice: p.salePrice,
    costPrice: p.costPrice,
    currentStock: 0,
    unit: p.unit,
    imageUrl: p.imageUrl,
    minOrderQty: 1,
    orderQtyStep: 1,
    isPublic: true,
    isFeatured: idx < 3,
    isActive: true,
    createdBy: ownerUserId,
    deletedAt: null,
    createdAt: new Date(nowBase.getTime() + idx * 3600_000),
    updatedAt: new Date(nowBase.getTime() + idx * 3600_000),
  }));

  await db.insert(products).values(newProducts);

  // Initial stock-in for each new product
  await db.transaction(async (tx) => {
    for (const p of newProducts) {
      const template = toAdd.find((t) => t.sku === p.sku)!;
      await createStockTransactionTx(tx, {
        organizationId: NEXIS_ORG_ID,
        userId: ownerUserId,
        productId: p.id,
        type: "in",
        quantity: template.initialStock,
        referenceType: "manual",
        notes: `Nhap kho ban dau cho ${p.name}`,
        createdAt: p.createdAt,
      });
    }
  });

  console.log(`[products] Added ${newProducts.length} new products. Total now: ${existing.length + newProducts.length}`);
  return [...existing, ...newProducts.map((p) => ({ id: p.id, sku: p.sku }))];
}

async function ensureCustomers(ownerUserId: string, ownerMemberId: string) {
  const existing = await db.query.customers.findMany({
    where: eq(customers.organizationId, NEXIS_ORG_ID),
    columns: { id: true, phone: true },
  });

  const existingPhones = new Set(existing.map((c) => c.phone ?? ""));
  const toAdd = CUSTOMER_TEMPLATES.filter((c) => !existingPhones.has(c.phone));

  if (existing.length >= TARGET_CUSTOMER_COUNT && toAdd.length === 0) {
    console.log(`[customers] Already ${existing.length} customers. Skipping.`);
    return existing;
  }

  const newCustomers = toAdd.map((c, idx) => ({
    id: `nexis-cust-${randomUUID().slice(0, 12)}`,
    organizationId: NEXIS_ORG_ID,
    customerCode: `KH-NX-${String(existing.length + idx + 1).padStart(4, "0")}`,
    name: c.name,
    customerType: c.type,
    status: "active",
    phone: c.phone,
    email: c.email,
    address: c.address,
    notes: null,
    createdBy: ownerUserId,
    assignedTo: ownerMemberId,
    deletedAt: null,
    createdAt: daysAgo(randomBetween(20, 30)),
    updatedAt: new Date(),
  }));

  if (newCustomers.length > 0) {
    await db.insert(customers).values(newCustomers);
    console.log(`[customers] Added ${newCustomers.length} new customers. Total now: ${existing.length + newCustomers.length}`);
  } else {
    console.log(`[customers] No new customers to add.`);
  }

  return [...existing, ...newCustomers.map((c) => ({ id: c.id, phone: c.phone }))];
}

async function ensureOrders(ownerUserId: string, ownerMemberId: string, productIds: string[], customerIds: string[]) {
  const existing = await db.query.orders.findMany({
    where: and(
      eq(orders.organizationId, NEXIS_ORG_ID),
      eq(orders.source, "internal_pos")
    ),
    columns: { id: true },
  });

  const needed = Math.max(0, TARGET_ORDER_COUNT - existing.length);
  if (needed === 0) {
    console.log(`[orders] Already ${existing.length} orders. Skipping.`);
    return;
  }

  // Load product price info
  const allProducts = await db.query.products.findMany({
    where: eq(products.organizationId, NEXIS_ORG_ID),
    columns: { id: true, name: true, sku: true, salePrice: true, unit: true },
  });
  const productById = new Map(allProducts.map((p) => [p.id, p]));

  // Status distribution: 60% completed/paid, 20% pending, 10% confirmed, 10% cancelled
  const statusBuckets = [
    ...Array(Math.ceil(needed * 0.6)).fill({ s: "completed", ps: "paid", ss: "completed" }),
    ...Array(Math.ceil(needed * 0.2)).fill({ s: "pending", ps: "pending", ss: "pending" }),
    ...Array(Math.ceil(needed * 0.1)).fill({ s: "confirmed", ps: "paid", ss: "shipping" }),
    ...Array(Math.ceil(needed * 0.1)).fill({ s: "cancelled", ps: "pending", ss: "cancelled" }),
  ].slice(0, needed);

  const paymentMethods = ["cash", "bank_transfer", "gateway", "cod"];

  let createdCount = 0;
  await db.transaction(async (tx) => {
    for (let i = 0; i < needed; i++) {
      const bucket = statusBuckets[i];
      const customerId = pickRandom(customerIds);
      const itemCount = randomBetween(1, 4);
      const pickedProductIds = pickRandomMany(productIds, itemCount);
      const items = pickedProductIds.map((pid) => {
        const p = productById.get(pid)!;
        const qty = randomBetween(1, 5);
        return {
          productId: pid,
          productName: p.name,
          productSku: p.sku,
          productUnit: p.unit,
          quantity: qty,
          unitPrice: p.salePrice,
          subtotal: qty * p.salePrice,
        };
      });
      const subtotal = items.reduce((s, it) => s + it.subtotal, 0);
      const discountAmount = Math.random() < 0.3 ? Math.floor(subtotal * 0.05) : 0;
      const shippingFee = Math.random() < 0.5 ? randomBetween(20, 50) * 1000 : 0;
      const total = subtotal - discountAmount + shippingFee;

      const createdAt = daysAgo(randomBetween(0, ORDER_DAYS_SPAN));
      const updatedAt = new Date(createdAt.getTime() + randomBetween(1, 48) * 3600_000);
      const orderId = `nexis-order-${randomUUID().slice(0, 12)}`;
      const orderNumber = `OD-${createdAt.getFullYear()}${String(createdAt.getMonth() + 1).padStart(2, "0")}${String(createdAt.getDate()).padStart(2, "0")}-${String(existing.length + i + 1).padStart(4, "0")}`;

      await tx.insert(orders).values({
        id: orderId,
        organizationId: NEXIS_ORG_ID,
        customerId,
        orderNumber,
        status: bucket.s,
        paymentStatus: bucket.ps,
        shippingStatus: bucket.ss,
        paymentMethod: pickRandom(paymentMethods),
        source: "internal_pos",
        subtotal,
        discountAmount,
        itemDiscountTotal: 0,
        taxTotal: 0,
        shippingFee,
        total,
        notes: null,
        isPublicOrder: false,
        deliveryInfo: JSON.stringify({
          source: "internal_pos",
          recipientName: "Khach hang",
          recipientPhone: "0900000000",
          recipientAddress: "Dia chi giao hang",
        }),
        createdBy: ownerUserId,
        assignedTo: ownerMemberId,
        createdAt,
        updatedAt,
      });

      await tx.insert(orderItems).values(
        items.map((it) => ({
          id: randomUUID(),
          orderId,
          productId: it.productId,
          productName: it.productName,
          productSku: it.productSku,
          productUnit: it.productUnit,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          listPrice: it.unitPrice,
          sellingPrice: it.unitPrice,
          discountAmount: 0,
          taxAmount: 0,
          priceSource: "sale_price",
          subtotal: it.subtotal,
          createdAt,
        }))
      );

      // Auto-create income for paid orders
      if (bucket.ps === "paid") {
        await tx.insert(incomes).values({
          id: randomUUID(),
          organizationId: NEXIS_ORG_ID,
          name: orderNumber,
          categoryId: "orders",
          referenceId: orderId,
          amount: total,
          expectedDate: createdAt,
          receivedDate: updatedAt,
          notes: null,
          createdBy: ownerUserId,
          createdAt,
          updatedAt,
        });
      }

      // Auto stock-out for completed shipments
      if (bucket.ss === "completed") {
        for (const it of items) {
          await createStockTransactionTx(tx, {
            organizationId: NEXIS_ORG_ID,
            userId: ownerUserId,
            productId: it.productId,
            type: "out",
            quantity: it.quantity,
            referenceType: "order",
            referenceId: orderId,
            notes: `Xuat kho cho ${orderNumber}`,
            createdAt: updatedAt,
          });
        }
      }

      createdCount++;
    }
  });

  console.log(`[orders] Added ${createdCount} new orders. Total now: ${existing.length + createdCount}`);
}

// ============ MAIN ============
async function main() {
  try {
    // Verify NEXIS exists
    const org = await db.query.organization.findFirst({
      where: eq(organization.id, NEXIS_ORG_ID),
    });
    if (!org) {
      throw new Error(`NEXIS organization not found (id=${NEXIS_ORG_ID})`);
    }
    console.log(`[init] Targeting organization: ${org.name} (${org.id})`);

    // Find owner member
    const ownerMember = await db.query.member.findFirst({
      where: and(eq(member.organizationId, NEXIS_ORG_ID), eq(member.role, "owner")),
    });
    if (!ownerMember) {
      throw new Error("No owner member found in NEXIS org");
    }
    console.log(`[init] Using owner member: ${ownerMember.id} (user=${ownerMember.userId})`);

    const productList = await ensureProducts(ownerMember.userId);
    const customerList = await ensureCustomers(ownerMember.userId, ownerMember.id);

    await ensureOrders(
      ownerMember.userId,
      ownerMember.id,
      productList.map((p) => p.id),
      customerList.map((c) => c.id)
    );

    console.log("\n[done] NEXIS demo data seed completed successfully!");
  } finally {
    await closeDb();
  }
}

main().catch((error) => {
  console.error("Seed NEXIS demo data failed:");
  console.error(error);
  process.exit(1);
});

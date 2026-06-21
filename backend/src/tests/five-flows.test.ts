/**
 * five-flows.test.ts
 *
 * Integration tests cho 5 luồng nghiệp vụ chính của Trevo:
 *
 *   Flow 1 – Xác thực & Phân quyền
 *   Flow 2 – Quản lý sản phẩm & Tồn kho
 *   Flow 3 – Đơn hàng nội bộ (POS)
 *   Flow 4 – Đơn hàng công khai & Thanh toán
 *   Flow 5 – Dòng tiền & Dashboard
 *
 * Run:
 *   npm run build && node dist/tests/five-flows.test.js
 *
 * Mỗi flow độc lập về assertion nhưng chia sẻ dữ liệu từ flow trước
 * (tương tự quy trình thực tế: phải có sản phẩm trước khi tạo đơn hàng).
 */

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { and, eq } from "drizzle-orm";
import { app } from "../app";
import { env } from "../config/env";
import { closeDb, db } from "../db";
import { closeCacheConnection } from "../lib/cache";
import { closeExternalRateLimitStore } from "../lib/external-rate-limit-store";
import { processPaymentEvent } from "../lib/payment-events";
import {
  apiKeys,
  auditLogs,
  customers,
  expenses,
  incomes,
  loyaltyLedger,
  member,
  orders,
  paymentEvents,
  organization,
  paymentTransactions,
  promotions,
  stockTransactions,
} from "../db/schema";
import { startBackgroundWorkers, stopBackgroundWorkers } from "../jobs/worker";
import { expireStalePublicOrdersService } from "../modules/public-order/public-order.service";

env.SEPAY_BANK_CODE ||= "MBBank";
env.SEPAY_BANK_ACCOUNT ||= "0123456789";
env.SEPAY_ACCOUNT_NAME ||= "TREVO TEST";
env.SEPAY_QR_TEMPLATE ||= "compact";
env.SEPAY_WEBHOOK_API_KEY ||= "sepay-test-webhook-key";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";
type AuthenticatedUser = { cookieHeader: string; userId: string };
type AuthenticatedMember = AuthenticatedUser & {
  organizationId: string;
  memberId: string;
};

// ---------------------------------------------------------------------------
// Shared state
// ---------------------------------------------------------------------------

let baseUrl: string;
let unique: string;
let orgSlug: string;

// Accounts
let owner: AuthenticatedMember;
let defaultMember: AuthenticatedMember;
let restrictedMember: AuthenticatedMember;

// Reusable headers
let ownerH: Record<string, string>;
let memberH: Record<string, string>;
let restrictedH: Record<string, string>;

// Created entities
let categoryId: string;
let productId: string;
let customerAId: string;
let customerBId: string;
let internalOrderId: string;
let publicOrderId: string;

// Stats
const stats = {
  total: 0,
  passed: 0,
  failed: 0,
  errors: [] as string[],
};

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

function logFlow(number: number, title: string) {
  console.log(`\n${"=".repeat(64)}`);
  console.log(`  FLOW ${number}: ${title}`);
  console.log(`${"=".repeat(64)}`);
}

function logStep(label: string) {
  console.log(`  ▸ ${label}`);
}

async function check(label: string, fn: () => Promise<void> | void) {
  stats.total++;
  try {
    await fn();
    stats.passed++;
    console.log(`    ✓ ${label}`);
  } catch (error) {
    stats.failed++;
    const message = error instanceof Error ? error.message : String(error);
    stats.errors.push(`[${label}] ${message}`);
    console.error(`    ✗ ${label}`);
    console.error(`      ${message}`);
  }
}

// ---------------------------------------------------------------------------
// HTTP helpers (identical to integration.test.ts)
// ---------------------------------------------------------------------------

async function request(
  method: HttpMethod,
  path: string,
  options?: { headers?: Record<string, string>; body?: unknown },
) {
  const response = await requestRaw(method, path, options);
  if (!response.ok) {
    throw new Error(
      `${method} ${path} → ${response.status} ${JSON.stringify(response.data)}`,
    );
  }
  return response.data;
}

async function requestRaw(
  method: HttpMethod,
  path: string,
  options?: { headers?: Record<string, string>; body?: unknown },
) {
  const headers: Record<string, string> = {
    ...(options?.headers ?? {}),
    "Content-Type": "application/json",
  };

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  const normalizedData =
    data &&
    typeof data === "object" &&
    "success" in data &&
    "data" in data &&
    data.success === true
      ? data.data
      : data;

  return {
    ok: response.ok,
    status: response.status,
    data: normalizedData,
    headers: response.headers,
  };
}

function toCookieHeader(headers: Headers) {
  const setCookieHeaders =
    (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.() ??
    [];

  if (setCookieHeaders.length === 0) {
    const singleHeader = headers.get("set-cookie");
    if (!singleHeader) return "";
    return singleHeader
      .split(/,(?=[^;]+=[^;]+)/)
      .map((c) => c.split(";")[0]?.trim())
      .filter(Boolean)
      .join("; ");
  }

  return setCookieHeaders
    .map((c) => c.split(";")[0]?.trim())
    .filter(Boolean)
    .join("; ");
}

async function signUpTestUser(
  name: string,
  emailPrefix: string,
): Promise<AuthenticatedUser> {
  const email = `${emailPrefix}@example.com`;
  const password = `Pass-${randomUUID()}-123`;

  const signUpRes = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: env.APP_BASE_URL },
    body: JSON.stringify({ name, email, password }),
  });

  const body = await signUpRes.text().then((t) => (t ? JSON.parse(t) : null));
  if (!signUpRes.ok) {
    throw new Error(`Sign-up failed: ${signUpRes.status} ${JSON.stringify(body)}`);
  }

  const cookieHeader = toCookieHeader(signUpRes.headers);
  if (!cookieHeader) throw new Error("Sign-up did not return session cookie");

  const sessionRes = await fetch(`${baseUrl}/api/auth/get-session`, {
    method: "GET",
    headers: { Cookie: cookieHeader },
  });
  const session = await sessionRes.text().then((t) => (t ? JSON.parse(t) : null));
  if (!sessionRes.ok || !session?.user?.id) {
    throw new Error(`Session lookup failed: ${sessionRes.status}`);
  }

  return { cookieHeader, userId: session.user.id };
}

async function createOwner(): Promise<AuthenticatedMember> {
  const user = await signUpTestUser("Flow Owner", `flow-owner-${randomUUID()}`);
  const orgId = `flow-org-${randomUUID()}`;
  const mId = `flow-owner-m-${randomUUID()}`;
  const now = new Date();

  await db.insert(organization).values({
    id: orgId,
    name: "Five Flows Test Org",
    slug: null,
    logo: null,
    createdAt: now,
    metadata: null,
  });

  await db.insert(member).values({
    id: mId,
    organizationId: orgId,
    userId: user.userId,
    role: "owner",
    createdAt: now,
  });

  return { ...user, memberId: mId, organizationId: orgId };
}

async function createMember(
  orgId: string,
  label: string,
): Promise<AuthenticatedMember> {
  const user = await signUpTestUser(
    `Flow Member ${label}`,
    `flow-${label}-${randomUUID()}`,
  );
  const mId = `flow-${label}-m-${randomUUID()}`;

  await db.insert(member).values({
    id: mId,
    organizationId: orgId,
    userId: user.userId,
    role: "member",
    createdAt: new Date(),
  });

  return { ...user, organizationId: orgId, memberId: mId };
}

function buildHeaders(ctx: AuthenticatedMember) {
  return {
    Cookie: ctx.cookieHeader,
    "x-organization-id": ctx.organizationId,
  };
}

async function ensureSlug(orgId: string, suffix: string) {
  const slug = `flow-${suffix}`;
  await db
    .update(organization)
    .set({ slug })
    .where(eq(organization.id, orgId));
  return slug;
}

async function wait(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(
  predicate: () => Promise<boolean>,
  timeoutMs = 5_000,
  intervalMs = 100,
) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if (await predicate()) {
      return;
    }
    await wait(intervalMs);
  }

  throw new Error("Timed out waiting for async condition");
}

async function processPendingPaymentEventsForOrder(orderId: string) {
  const pendingEvents = await db.query.paymentEvents.findMany({
    where: and(
      eq(paymentEvents.orderId, orderId),
      eq(paymentEvents.status, "pending"),
    ),
    columns: { id: true },
  });

  for (const event of pendingEvents) {
    await processPaymentEvent(event.id);
  }
}

// ====================================================================
// FLOW 1: Xác thực & Phân quyền
// ====================================================================

async function flow1_AuthAndPermissions() {
  logFlow(1, "XÁC THỰC & PHÂN QUYỀN");

  // --- 1.1 Đăng ký tài khoản owner ---
  logStep("Đăng ký owner + tạo tổ chức");
  owner = await createOwner();
  unique = Date.now().toString();
  orgSlug = await ensureSlug(owner.organizationId, unique);
  ownerH = buildHeaders(owner);

  await check("Owner có cookie session hợp lệ", () => {
    assert(owner.cookieHeader.length > 0);
    assert(owner.userId.length > 0);
    assert(owner.organizationId.length > 0);
  });

  // --- 1.2 Tạo thành viên mặc định ---
  logStep("Tạo thành viên mặc định (role = member)");
  defaultMember = await createMember(owner.organizationId, "default");
  memberH = buildHeaders(defaultMember);

  await check("Member đăng ký thành công, thuộc cùng org", () => {
    assert.equal(defaultMember.organizationId, owner.organizationId);
    assert(defaultMember.memberId.length > 0);
  });

  // --- 1.3 Tạo job role có quyền giới hạn ---
  logStep("Tạo job role chỉ có quyền quản lý API key");
  const apiRole = await request("POST", "/api/v1/workspace/job-roles", {
    headers: ownerH,
    body: {
      name: `Flow-ApiOnly-${unique}`,
      description: "Only API key permission",
      permissions: {
        apiKey: { view: true, create: true, update: true },
      },
    },
  });

  await check("Job role tạo thành công, 3 quyền", () => {
    assert(apiRole.id);
    assert.equal(apiRole.enabledPermissionCount, 3);
  });

  // --- 1.4 Gán role cho thành viên hạn chế ---
  logStep("Tạo thành viên hạn chế & gán job role");
  restrictedMember = await createMember(owner.organizationId, "restricted");
  restrictedH = buildHeaders(restrictedMember);

  await request(
    "PATCH",
    `/api/v1/workspace/members/${restrictedMember.memberId}/profile`,
    { headers: ownerH, body: { jobRoleId: apiRole.id } },
  );

  const access = await request("GET", "/api/v1/workspace/access", {
    headers: restrictedH,
  });

  await check("Restricted member có quyền apiKey.create, không có customer.view", () => {
    assert.equal(access.source, "jobRole");
    assert.equal(access.permissions.apiKey.create, true);
    assert.equal(access.permissions.customer.view, false);
  });

  // --- 1.5 Kiểm tra chặn spoofing x-user-id ---
  logStep("Chặn spoofing x-user-id header");
  const spoofRes = await requestRaw("POST", "/api/v1/api-keys", {
    headers: { ...memberH, "x-user-id": owner.userId },
    body: { name: `Spoof-${unique}` },
  });

  await check("Spoofing x-user-id bị chặn (403)", () => {
    assert.equal(spoofRes.status, 403);
  });

  logStep("Chặn dùng x-organization-id của tổ chức khác");
  const foreignOwner = await createOwner();
  const crossOrgRes = await requestRaw("GET", "/api/v1/customers", {
    headers: {
      ...ownerH,
      "x-organization-id": foreignOwner.organizationId,
    },
  });

  await check("Spoofing x-organization-id bị chặn (403)", () => {
    assert.equal(crossOrgRes.status, 403);
  });

  // --- 1.6 Restricted member không xem được khách hàng ---
  logStep("Restricted member bị chặn xem khách hàng");
  const forbiddenCustomers = await requestRaw("GET", "/api/v1/customers", {
    headers: restrictedH,
  });

  await check("GET /customers trả 403 cho restricted member", () => {
    assert.equal(forbiddenCustomers.status, 403);
  });

  // --- 1.7 Xem danh sách thành viên ---
  logStep("Owner xem danh sách thành viên");
  const members = await request("GET", "/api/v1/workspace/members", {
    headers: ownerH,
  });

  await check("Tổ chức có ít nhất 3 thành viên", () => {
    assert(members.length >= 3);
  });
}

// ====================================================================
// FLOW 2: Quản lý Sản phẩm & Tồn kho
// ====================================================================

async function flow2_ProductAndStock() {
  logFlow(2, "QUẢN LÝ SẢN PHẨM & TỒN KHO");

  // --- 2.1 Tạo danh mục ---
  logStep("Tạo danh mục sản phẩm");
  const category = await request("POST", "/api/v1/categories", {
    headers: ownerH,
    body: { name: `Flow-Cat-${unique}`, description: "Flow test category" },
  });
  categoryId = category.id;

  await check("Danh mục tạo thành công", () => {
    assert(categoryId.length > 0);
  });

  logStep("Tạo nhà cung cấp cho luồng nhập kho");
  const supplier = await request("POST", "/api/v1/suppliers", {
    headers: ownerH,
    body: {
      code: `SUP-${unique}`,
      name: `Flow Supplier ${unique}`,
      phone: "0900999888",
    },
  });

  await check("Nhà cung cấp tạo thành công", () => {
    assert(supplier.id);
  });

  // --- 2.2 Tạo sản phẩm ---
  logStep("Tạo sản phẩm linh kiện điện tử");
  const product = await request("POST", "/api/v1/products", {
    headers: ownerH,
    body: {
      name: `Arduino Uno R3 (Flow-${unique})`,
      categoryId,
      supplierRef: supplier.id,
      salePrice: 250000,
      costPrice: 120000,
      sku: `ARD-${unique}`,
      unit: "cái",
      barcode: `8934567${unique.slice(-6)}`,
      minOrderQty: 1,
      lowStockThreshold: 5,
    },
  });
  productId = product.id;

  await check("Sản phẩm tạo thành công, tồn kho ban đầu = 0", () => {
    assert(productId.length > 0);
    assert.equal(product.currentStock, 0);
    assert.equal(product.salePrice, 250000);
    assert.equal(product.costPrice, 120000);
  });

  logStep("Chặn nhập kho nếu không có supplier");
  const stockInMissingSupplier = await requestRaw("POST", "/api/v1/stocks/transactions", {
    headers: ownerH,
    body: {
      productId,
      type: "in",
      quantity: 5,
      notes: "Nhập kho thiếu supplier",
    },
  });

  await check("Stock-in thiếu supplier bị chặn (400)", () => {
    assert.equal(stockInMissingSupplier.status, 400);
  });

  // --- 2.3 Nhập kho ---
  logStep("Nhập kho 50 sản phẩm");
  const stockIn = await request("POST", "/api/v1/stocks/transactions", {
    headers: ownerH,
    body: {
      productId,
      supplierId: supplier.id,
      type: "in",
      quantity: 50,
      notes: "Nhập hàng lô 1 - Flow test",
    },
  });

  await check("Giao dịch nhập kho tạo thành công", () => {
    assert(stockIn.id);
    assert.equal(stockIn.supplierId, supplier.id);
  });

  logStep("Lọc lịch sử kho theo supplier");
  const stockTransactionsBySupplier = await request(
    "GET",
    `/api/v1/stocks/transactions?productId=${productId}&supplierId=${supplier.id}`,
    { headers: ownerH },
  );

  await check("Lọc stock transaction theo supplier đúng 1 dữ liệu", () => {
    assert.equal(stockTransactionsBySupplier.length, 1);
    assert.equal(stockTransactionsBySupplier[0]?.supplierId, supplier.id);
  });

  const supplierDetail = await request("GET", `/api/v1/suppliers/${supplier.id}`, {
    headers: ownerH,
  });

  await check("Chi tiết supplier phản ánh đúng nhập kho và sản phẩm gắn", () => {
    assert.equal(supplierDetail.activeProductCount, 1);
    assert.equal(supplierDetail.stockSummary.stockInCount, 1);
    assert.equal(supplierDetail.stockSummary.stockInQuantity, 50);
    assert.equal(supplierDetail.linkedProducts.length, 1);
    assert.equal(supplierDetail.recentStockTransactions.length, 1);
  });

  // --- 2.4 Kiểm tra tồn kho sau nhập ---
  logStep("Kiểm tra tồn kho sau nhập");
  const qtyAfterIn = await request(
    "GET",
    `/api/v1/stocks/quantities?productIds=${productId}`,
    { headers: ownerH },
  );

  await check("Tồn kho = 50 sau nhập", () => {
    assert.equal(qtyAfterIn.quantities[productId], 50);
  });

  // --- 2.5 Xuất kho thủ công ---
  logStep("Xuất kho 5 sản phẩm (thủ công)");
  await request("POST", "/api/v1/stocks/transactions", {
    headers: ownerH,
    body: {
      productId,
      type: "out",
      quantity: 5,
      notes: "Xuất mẫu demo cho khách",
    },
  });

  const qtyAfterOut = await request(
    "GET",
    `/api/v1/stocks/quantities?productIds=${productId}`,
    { headers: ownerH },
  );

  await check("Tồn kho = 45 sau xuất thủ công", () => {
    assert.equal(qtyAfterOut.quantities[productId], 45);
  });

  // --- 2.6 Audit log ghi lại nhập kho ---
  logStep("Audit log ghi nhận nhập kho");
  const auditRows = await db.query.auditLogs.findMany({
    where: and(
      eq(auditLogs.organizationId, owner.organizationId),
      eq(auditLogs.action, "stock.manual_adjustment"),
      eq(auditLogs.entityId, stockIn.id),
    ),
    columns: { id: true },
  });

  await check("Có 1 audit log cho nhập kho", () => {
    assert.equal(auditRows.length, 1);
  });

  // --- 2.7 Danh sách sản phẩm cập nhật tồn kho ---
  logStep("GET /products phản ánh tồn kho mới");
  const products = await request("GET", "/api/v1/products", {
    headers: ownerH,
  });
  const found = products.find(
    (p: { id: string; currentStock: number }) => p.id === productId,
  );

  await check("Product trong danh sách có currentStock = 45", () => {
    assert.equal(found?.currentStock, 45);
  });

  // --- 2.8 Phieu nhap hang theo supplier ---
  logStep("Tao san pham rieng cho luong phieu nhap");
  const purchaseOrderProduct = await request("POST", "/api/v1/products", {
    headers: ownerH,
    body: {
      name: `PO Product ${unique}`,
      categoryId,
      supplierRef: supplier.id,
      salePrice: 180000,
      costPrice: 115000,
      sku: `PO-${unique}`,
      unit: "cai",
    },
  });
  const purchaseOrderProductId = purchaseOrderProduct.id;

  await check("San pham cho phieu nhap tao thanh cong, ton kho ban dau = 0", () => {
    assert(purchaseOrderProductId);
    assert.equal(purchaseOrderProduct.currentStock, 0);
  });

  logStep("Tao phieu nhap ban nhap");
  const purchaseOrderDraft = await request("POST", "/api/v1/purchase-orders", {
    headers: ownerH,
    body: {
      supplierId: supplier.id,
      notes: "Flow purchase order draft",
      items: [
        {
          productId: purchaseOrderProductId,
          quantity: 12,
          unitCost: 115000,
        },
      ],
    },
  });

  await check("Phieu nhap ban nhap tao thanh cong", () => {
    assert(purchaseOrderDraft.id);
    assert.equal(purchaseOrderDraft.status, "draft");
    assert.equal(purchaseOrderDraft.itemCount, 1);
    assert.equal(purchaseOrderDraft.totalCost, 1380000);
  });

  logStep("Xem chi tiet va nhan hang cho phieu nhap");
  const purchaseOrderDetail = await request(
    "GET",
    `/api/v1/purchase-orders/${purchaseOrderDraft.id}`,
    { headers: ownerH },
  );

  await check("Chi tiet phieu nhap tra snapshot dung", () => {
    assert.equal(purchaseOrderDetail.status, "draft");
    assert.equal(purchaseOrderDetail.supplier.id, supplier.id);
    assert.equal(purchaseOrderDetail.items.length, 1);
    assert.equal(purchaseOrderDetail.items[0]?.productId, purchaseOrderProductId);
    assert.equal(purchaseOrderDetail.items[0]?.receivedQuantity, 0);
    assert.equal(purchaseOrderDetail.items[0]?.pendingQuantity, 12);
  });

  const orderedPurchaseOrder = await request(
    "POST",
    `/api/v1/purchase-orders/${purchaseOrderDraft.id}/order`,
    { headers: ownerH },
  );

  await check("Phieu nhap co the chuyen sang da dat hang", () => {
    assert.equal(orderedPurchaseOrder.status, "ordered");
    assert(orderedPurchaseOrder.orderedAt);
  });

  const partiallyReceivedPurchaseOrder = await request(
    "POST",
    `/api/v1/purchase-orders/${purchaseOrderDraft.id}/receive`,
    {
      headers: ownerH,
      body: {
        items: [
          {
            itemId: purchaseOrderDetail.items[0].id,
            quantity: 5,
          },
        ],
      },
    },
  );

  await check("Nhan mot phan phieu nhap cap nhat tien do va chi phi", async () => {
    assert.equal(partiallyReceivedPurchaseOrder.status, "partially_received");
    assert.equal(partiallyReceivedPurchaseOrder.totalReceivedQuantity, 5);
    assert.equal(partiallyReceivedPurchaseOrder.pendingQuantity, 7);
    assert.equal(partiallyReceivedPurchaseOrder.receivedAt, null);
    assert.equal(partiallyReceivedPurchaseOrder.expenseRecord?.amount, 575000);
  });

  const receivedPurchaseOrder = await request(
    "POST",
    `/api/v1/purchase-orders/${purchaseOrderDraft.id}/receive`,
    {
      headers: ownerH,
      body: {
        items: [
          {
            itemId: purchaseOrderDetail.items[0].id,
            quantity: 7,
          },
        ],
      },
    },
  );

  await check("Nhan du phieu nhap tao stock-in va expense tong", async () => {
    assert.equal(receivedPurchaseOrder.status, "received");
    assert(receivedPurchaseOrder.receivedAt);
    assert.equal(receivedPurchaseOrder.totalReceivedQuantity, 12);
    assert.equal(receivedPurchaseOrder.expenseRecord?.amount, 1380000);

    const qty = await request(
      "GET",
      `/api/v1/stocks/quantities?productIds=${purchaseOrderProductId}`,
      { headers: ownerH },
    );
    assert.equal(qty.quantities[purchaseOrderProductId], 12);

    const stockRows = await db.query.stockTransactions.findMany({
      where: and(
        eq(stockTransactions.organizationId, owner.organizationId),
        eq(stockTransactions.referenceType, "purchase_order"),
        eq(stockTransactions.referenceId, purchaseOrderDraft.id),
      ),
      columns: {
        id: true,
        supplierId: true,
        quantity: true,
        type: true,
      },
    });
    assert.equal(stockRows.length, 2);
    assert.equal(stockRows.every((row) => row.supplierId === supplier.id), true);
    assert.equal(stockRows.reduce((sum, row) => sum + row.quantity, 0), 12);
    assert.equal(stockRows.every((row) => row.type === "in"), true);

    const expenseRows = await db.query.expenses.findMany({
      where: and(
        eq(expenses.organizationId, owner.organizationId),
        eq(expenses.categoryId, "stock_in"),
        eq(expenses.referenceId, purchaseOrderDraft.id),
      ),
      columns: {
        id: true,
        amount: true,
      },
    });
    assert.equal(expenseRows.length, 1);
    assert.equal(expenseRows[0]?.amount, 1380000);
  });

  logStep("Huy mot phieu nhap ban nhap khac");
  const cancelledPurchaseOrder = await request("POST", "/api/v1/purchase-orders", {
    headers: ownerH,
    body: {
      supplierId: supplier.id,
      notes: "Flow purchase order cancel",
      items: [
        {
          productId: purchaseOrderProductId,
          quantity: 2,
          unitCost: 115000,
        },
      ],
    },
  });
  const orderedCancelledPurchaseOrder = await request(
    "POST",
    `/api/v1/purchase-orders/${cancelledPurchaseOrder.id}/order`,
    { headers: ownerH },
  );
  await check("Phieu nhap khac co the chuyen sang da dat hang truoc khi huy", () => {
    assert.equal(orderedCancelledPurchaseOrder.status, "ordered");
  });
  const cancelledPurchaseOrderDetail = await request(
    "POST",
    `/api/v1/purchase-orders/${cancelledPurchaseOrder.id}/cancel`,
    { headers: ownerH },
  );

  await check("Phieu nhap ban nhap co the huy", () => {
    assert.equal(cancelledPurchaseOrderDetail.status, "cancelled");
    assert(cancelledPurchaseOrderDetail.cancelledAt);
  });

  logStep("Supplier detail cap nhat them luong nhap tu phieu nhap");
  const supplierDetailAfterPurchaseOrder = await request("GET", `/api/v1/suppliers/${supplier.id}`, {
    headers: ownerH,
  });

  await check("Supplier detail cong don manual stock-in va purchase order", () => {
    assert.equal(supplierDetailAfterPurchaseOrder.activeProductCount, 2);
    assert.equal(supplierDetailAfterPurchaseOrder.stockSummary.stockInCount, 3);
    assert.equal(supplierDetailAfterPurchaseOrder.stockSummary.stockInQuantity, 62);
    assert.equal(supplierDetailAfterPurchaseOrder.linkedProducts.length, 2);
    assert(supplierDetailAfterPurchaseOrder.recentStockTransactions.length >= 3);
  });
}

// ====================================================================
// FLOW 3: Đơn hàng nội bộ (POS)
// ====================================================================

async function flow3_InternalOrder() {
  logFlow(3, "ĐƠN HÀNG NỘI BỘ (POS)");

  // --- 3.1 Tạo khách hàng ---
  logStep("Tạo 2 khách hàng");
  const custA = await request("POST", "/api/v1/customers", {
    headers: ownerH,
    body: {
      name: `Nguyễn Văn A (Flow-${unique})`,
      phone: "0900000001",
      email: `nva-${unique}@example.com`,
      type: "individual",
    },
  });
  customerAId = custA.id;

  const custB = await request("POST", "/api/v1/customers", {
    headers: memberH,
    body: {
      name: `Công ty TNHH B (Flow-${unique})`,
      phone: "0900000002",
      type: "business",
      companyName: "TNHH Linh Kiện B",
    },
  });
  customerBId = custB.id;

  await check("2 khách hàng tạo thành công", () => {
    assert(customerAId.length > 0);
    assert(customerBId.length > 0);
  });

  logStep("Khoa loyalty khoi API update thu cong");
  const loyaltyManualUpdate = await requestRaw(
    "PATCH",
    `/api/v1/customers/${customerAId}`,
    {
      headers: ownerH,
      body: {
        loyaltyTier: "Gold",
        loyaltyPoints: 999,
      },
    },
  );

  await check("PATCH loyalty thu cong bi tu choi (400)", () => {
    assert.equal(loyaltyManualUpdate.status, 400);
  });

  logStep("Ma khuyen mai tang usedCount khi tao don va giam lai khi huy");
  const promotion = await request("POST", "/api/v1/promotions", {
    headers: ownerH,
    body: {
      code: `FLOWPROMO-${unique}`,
      name: `Flow promo ${unique}`,
      discountType: "fixed",
      discountValue: 10000,
      minOrderSubtotal: 50000,
    },
  });
  const promotedOrder = await request("POST", "/api/v1/orders", {
    headers: ownerH,
    body: {
      customerId: customerAId,
      promotionCode: promotion.code,
      items: [{ productId, quantity: 1 }],
      paymentMethod: "cash",
      notes: "Flow promo order",
    },
  });

  await check("Promotion usedCount duoc cong va rollback khi huy don", async () => {
    const afterCreate = await db.query.promotions.findFirst({
      where: and(
        eq(promotions.organizationId, owner.organizationId),
        eq(promotions.id, promotion.id),
      ),
      columns: {
        usedCount: true,
      },
    });
    assert.equal(afterCreate?.usedCount, 1);

    await request("PATCH", `/api/v1/orders/${promotedOrder.id}/status`, {
      headers: ownerH,
      body: { status: "cancelled" },
    });

    const afterCancel = await db.query.promotions.findFirst({
      where: and(
        eq(promotions.organizationId, owner.organizationId),
        eq(promotions.id, promotion.id),
      ),
      columns: {
        usedCount: true,
      },
    });
    assert.equal(afterCancel?.usedCount, 0);
  });

  // --- 3.2 Tạo đơn hàng nội bộ ---
  logStep("Tạo đơn hàng nội bộ (5 sản phẩm, cash)");
  const order = await request("POST", "/api/v1/orders", {
    headers: memberH,
    body: {
      customerId: customerAId,
      items: [{ productId, quantity: 5 }],
      paymentMethod: "cash",
      notes: "Đơn hàng Flow test – nội bộ",
    },
  });
  internalOrderId = order.id;

  await check("Đơn hàng tạo thành công", () => {
    assert(internalOrderId.length > 0);
    assert.equal(order.taxTotal, 125000);
    assert.equal(order.total, 5 * 250000 + 125000);
  });

  // --- 3.3 Tồn kho giảm sau tạo đơn ---
  logStep("Kiểm tra tồn kho giảm 5 sau tạo đơn");
  const qtyAfterOrder = await request(
    "GET",
    `/api/v1/stocks/quantities?productIds=${productId}`,
    { headers: ownerH },
  );

  await check("Tồn kho = 40 (45 - 5)", () => {
    assert.equal(qtyAfterOrder.quantities[productId], 40);
  });

  // --- 3.4 Không cho completed khi chưa xác nhận ---
  logStep("Chặn hoàn thành đơn khi chưa qua quy trình");
  const invalidComplete = await requestRaw(
    "PATCH",
    `/api/v1/orders/${internalOrderId}/status`,
    { headers: memberH, body: { status: "completed" } },
  );

  await check("Hoàn thành đơn trực tiếp bị từ chối (400)", () => {
    assert.equal(invalidComplete.status, 400);
  });

  // --- 3.5 Cập nhật trạng thái: giao hàng → thanh toán ---
  logStep("Cập nhật trạng thái: shipping → paid");
  await request("PATCH", `/api/v1/orders/${internalOrderId}/status`, {
    headers: memberH,
    body: { shippingStatus: "shipping" },
  });

  await request("PATCH", `/api/v1/orders/${internalOrderId}/status`, {
    headers: memberH,
    body: { paymentStatus: "paid" },
  });

  await check("Sau paid, hệ thống tạo income tự động", async () => {
    const incomeRows = await db.query.incomes.findMany({
      where: and(
        eq(incomes.referenceId, internalOrderId),
        eq(incomes.categoryId, "orders"),
      ),
      columns: { id: true },
    });
    assert.equal(incomeRows.length, 1);
  });

  await check("Khach hang duoc cong diem loyalty va len hang tu dong", async () => {
    const customer = await db.query.customers.findFirst({
      where: and(
        eq(customers.id, customerAId),
        eq(customers.organizationId, owner.organizationId),
      ),
      columns: {
        loyaltyPoints: true,
        loyaltyTier: true,
      },
    });

    assert.equal(customer?.loyaltyPoints, 137);
    assert.equal(customer?.loyaltyTier, "Silver");
  });

  await check("Loyalty ledger ghi nhan bien dong diem tu don paid", async () => {
    const ledgerRows = await db.query.loyaltyLedger.findMany({
      where: and(
        eq(loyaltyLedger.organizationId, owner.organizationId),
        eq(loyaltyLedger.customerId, customerAId)
      ),
      columns: {
        referenceType: true,
        referenceId: true,
        points: true,
        balanceAfter: true,
      },
    });

    assert.equal(ledgerRows.length, 1);
    assert.equal(ledgerRows[0]?.referenceType, "order");
    assert.equal(Number(ledgerRows[0]?.points ?? 0), 137);
    assert.equal(Number(ledgerRows[0]?.balanceAfter ?? 0), 137);
    assert.equal(typeof ledgerRows[0]?.referenceId, "string");
  });

  // --- 3.6 Member không sửa đơn của owner ---
  logStep("Kiểm tra scope: member không sửa đơn owner");
  logStep("Doi diem loyalty va kiem tra ledger");
  const redeemResponse = await request("POST", `/api/v1/customers/${customerAId}/loyalty/redeem`, {
    headers: ownerH,
    body: {
      points: 25,
      note: "Doi diem test phase D",
    },
  });

  await check("Redeem loyalty cap nhat so du khach hang", async () => {
    assert.equal(Number(redeemResponse.customer?.loyaltyPoints ?? 0), 112);
    assert.equal(redeemResponse.customer?.loyaltyTier, "Silver");
    assert.equal(redeemResponse.loyaltyEntry?.entryType, "redeem");
    assert.equal(Number(redeemResponse.loyaltyEntry?.points ?? 0), -25);
  });

  await check("Loyalty ledger luu them dong redeem voi balance moi", async () => {
    const ledgerRows = await db.query.loyaltyLedger.findMany({
      where: and(
        eq(loyaltyLedger.organizationId, owner.organizationId),
        eq(loyaltyLedger.customerId, customerAId)
      ),
      columns: {
        entryType: true,
        points: true,
        balanceAfter: true,
        note: true,
      },
    });

    const redeemEntry = ledgerRows.find((row) => row.entryType === "redeem");
    assert.equal(ledgerRows.length, 2);
    assert(redeemEntry);
    assert.equal(Number(redeemEntry?.points ?? 0), -25);
    assert.equal(Number(redeemEntry?.balanceAfter ?? 0), 112);
    assert.equal(redeemEntry?.note, "Doi diem test phase D");
  });

  const overRedeemAttempt = await requestRaw(
    "POST",
    `/api/v1/customers/${customerAId}/loyalty/redeem`,
    {
      headers: ownerH,
      body: {
        points: 9999,
      },
    },
  );

  await check("Redeem vuot so du bi chan (400)", () => {
    assert.equal(overRedeemAttempt.status, 400);
  });

  const ownerOrder = await request("POST", "/api/v1/orders", {
    headers: ownerH,
    body: {
      customerId: customerBId,
      items: [{ productId, quantity: 2 }],
      paymentMethod: "gateway",
      notes: "Đơn của owner",
    },
  });

  const forbiddenUpdate = await requestRaw(
    "PATCH",
    `/api/v1/orders/${ownerOrder.id}/status`,
    { headers: memberH, body: { shippingStatus: "shipping" } },
  );

  await check("Member bị chặn sửa đơn owner (403)", () => {
    assert.equal(forbiddenUpdate.status, 403);
  });

  // --- 3.7 Hủy đơn → hoàn kho ---
  logStep("Hủy đơn owner → hoàn kho");
  await request("PATCH", `/api/v1/orders/${ownerOrder.id}/status`, {
    headers: ownerH,
    body: { status: "cancelled" },
  });

  const qtyAfterCancel = await request(
    "GET",
    `/api/v1/stocks/quantities?productIds=${productId}`,
    { headers: ownerH },
  );

  await check("Hủy đơn → tồn kho hoàn trả: 40 + 2 = 42 (đã trừ 5 flow-order + 2 owner-order, hoàn 2)", () => {
    // After flow3: 45 (from flow2) → -5 (internal order) → -2 (owner order) → +2 (cancel) = 40
    assert.equal(qtyAfterCancel.quantities[productId], 40);
  });
}

// ====================================================================
// FLOW 4: Đơn hàng công khai & Thanh toán
// ====================================================================

async function flow4_PublicOrderAndPayment() {
  await db
    .update(organization)
    .set({
      metadata: JSON.stringify({
        payment: {
          provider: "sepay",
        },
      }),
    })
    .where(eq(organization.id, owner.organizationId));
  logFlow(4, "ĐƠN HÀNG CÔNG KHAI & THANH TOÁN");

  // --- 4.1 Tạo đơn công khai ---
  logStep("Tạo đơn hàng công khai (không cần đăng nhập)");
  const publicOrder = await request(
    "POST",
    `/api/public/${orgSlug}/orders`,
    {
      body: {
        customerName: `Khách lẻ công khai ${unique}`,
        customerPhone: "0900000099",
        customerAddress: "123 Nguyễn Huệ, Quận 1, TP.HCM",
        items: [{ productId, quantity: 3 }],
      },
    },
  );
  publicOrderId = publicOrder.id;

  await check("Đơn công khai tạo thành công", () => {
    assert(publicOrderId.length > 0);
  });

  // --- 4.2 Tồn kho giảm ---
  logStep("Tồn kho giảm 3 sau đơn công khai");
  const qtyAfterPublic = await request(
    "GET",
    `/api/v1/stocks/quantities?productIds=${productId}`,
    { headers: ownerH },
  );

  await check("Tồn kho = 37 (40 - 3)", () => {
    assert.equal(qtyAfterPublic.quantities[productId], 37);
  });

  // --- 4.3 Khởi tạo thanh toán ---
  logStep("Khởi tạo thanh toán cho đơn công khai");
  const paymentInit = await request(
    "POST",
    `/api/public/${orgSlug}/orders/${publicOrderId}/payment/init`,
  );

  await check("Payment init trả paymentToken + providerTransactionId", () => {
    assert.equal(typeof paymentInit.paymentToken, "string");
    assert.equal(typeof paymentInit.providerTransactionId, "string");
  });

  // --- 4.4 Callback thanh toán thất bại ---
  logStep("Giả lập callback thanh toán thất bại");
  await request("POST", "/api/public/payments/demo-callback", {
    body: {
      paymentToken: paymentInit.paymentToken,
      providerTransactionId: paymentInit.providerTransactionId,
      status: "failed",
    },
  });

  const statusAfterFail = await request(
    "GET",
    `/api/public/${orgSlug}/orders/${publicOrderId}/status`,
  );

  await check("Thanh toán thất bại → đơn bị hủy, hoàn kho", async () => {
    assert.equal(statusAfterFail.paymentStatus, "failed");
    assert.equal(statusAfterFail.status, "cancelled");
    assert.equal(statusAfterFail.shippingStatus, "cancelled");

    const qty = await request(
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerH },
    );
    assert.equal(qty.quantities[productId], 40); // 37 + 3 hoàn
  });

  // --- 4.5 Callback trùng lặp không gây side-effect ---
  logStep("Callback trùng lặp idempotent");
  await request("POST", "/api/public/payments/demo-callback", {
    body: {
      paymentToken: paymentInit.paymentToken,
      providerTransactionId: paymentInit.providerTransactionId,
      status: "failed",
    },
  });

  await check("Stock không đổi sau callback trùng", async () => {
    const qty = await request(
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerH },
    );
    assert.equal(qty.quantities[productId], 40);
  });

  // --- 4.6 Đơn thanh toán thành công ---
  logStep("Tạo đơn mới + thanh toán thành công");
  const paidOrder = await request(
    "POST",
    `/api/public/${orgSlug}/orders`,
    {
      body: {
        customerName: `Khách thanh toán OK ${unique}`,
        customerPhone: "0900000088",
        customerAddress: "456 Lê Lợi, Quận 1, TP.HCM",
        items: [{ productId, quantity: 2 }],
      },
    },
  );

  const paidInit = await request(
    "POST",
    `/api/public/${orgSlug}/orders/${paidOrder.id}/payment/init`,
  );

  await request("POST", "/api/public/payments/demo-callback", {
    body: {
      paymentToken: paidInit.paymentToken,
      providerTransactionId: paidInit.providerTransactionId,
      status: "paid",
    },
  });

  const paidStatus = await request(
    "GET",
    `/api/public/${orgSlug}/orders/${paidOrder.id}/status`,
  );

  await check("Thanh toán thành công → confirmed, paid, pending shipping", () => {
    assert.equal(paidStatus.paymentStatus, "paid");
    assert.equal(paidStatus.status, "confirmed");
    assert.equal(paidStatus.shippingStatus, "pending");
  });

  await check("Income tự động tạo cho đơn paid", async () => {
    await waitFor(async () => {
      await processPendingPaymentEventsForOrder(paidOrder.id);
      const rows = await db.query.incomes.findMany({
        where: and(
          eq(incomes.referenceId, paidOrder.id),
          eq(incomes.categoryId, "orders"),
        ),
        columns: { id: true },
      });
      return rows.length === 1;
    });

    const rows = await db.query.incomes.findMany({
      where: and(
        eq(incomes.referenceId, paidOrder.id),
        eq(incomes.categoryId, "orders"),
      ),
      columns: { id: true },
    });
    assert.equal(rows.length, 1);
  });

  // --- 4.7 Timeout cleanup (hết hạn đơn cũ) ---
  logStep("Dọn đơn hết hạn (expire stale public orders)");
  const staleOrder = await request(
    "POST",
    `/api/public/${orgSlug}/orders`,
    {
      body: {
        customerName: `Khách timeout ${unique}`,
        customerPhone: "0900000077",
        customerAddress: "789 Trần Hưng Đạo, TP.HCM",
        items: [{ productId, quantity: 1 }],
      },
    },
  );

  // Backdate to 16 minutes ago
  const staleDate = new Date(Date.now() - 16 * 60 * 1000);
  await db
    .update(orders)
    .set({ createdAt: staleDate, updatedAt: staleDate })
    .where(
      and(
        eq(orders.id, staleOrder.id),
        eq(orders.organizationId, owner.organizationId),
      ),
    );

  const cleanupResult = await expireStalePublicOrdersService({ now: new Date() });

  await check("Cleanup hủy ít nhất 1 đơn hết hạn + hoàn kho", () => {
    assert(cleanupResult.expiredOrderCount >= 1);
  });
}

// ====================================================================
// FLOW 5: Dòng tiền & Dashboard
// ====================================================================

async function flow5_CashflowAndDashboard() {
  logFlow(5, "DÒNG TIỀN & DASHBOARD");

  // --- 5.1 Sync income từ đơn hàng ---
  logStep("Sync thu từ đơn hàng đã thanh toán");
  const syncIncome1 = await request(
    "POST",
    "/api/v1/cashflow/sync/orders-to-incomes",
    { headers: ownerH },
  );

  await check("Sync income trả syncedCount (number)", () => {
    assert.equal(typeof syncIncome1.syncedCount, "number");
  });

  // --- 5.2 Sync idempotent ---
  logStep("Sync lần 2 = idempotent");
  const syncIncome2 = await request(
    "POST",
    "/api/v1/cashflow/sync/orders-to-incomes",
    { headers: ownerH },
  );

  await check("Sync lần 2 syncedCount = 0", () => {
    assert.equal(syncIncome2.syncedCount, 0);
  });

  // --- 5.3 Sync chi phí nhập kho ---
  logStep("Sync chi phí từ nhập kho");
  const syncExpense1 = await request(
    "POST",
    "/api/v1/cashflow/sync/stock-in-to-expenses",
    { headers: ownerH },
  );

  await check("Sync expense từ nhập kho thành công", () => {
    assert.equal(typeof syncExpense1.syncedCount, "number");
  });

  const syncExpense2 = await request(
    "POST",
    "/api/v1/cashflow/sync/stock-in-to-expenses",
    { headers: ownerH },
  );

  await check("Sync expense lần 2 idempotent", () => {
    assert.equal(syncExpense2.syncedCount, 0);
  });

  // --- 5.4 Cashflow summary ---
  logStep("Lấy tổng hợp dòng tiền");
  const summary = await request("GET", "/api/v1/cashflow/summary", {
    headers: ownerH,
  });

  await check("Summary có income, expense, net", () => {
    assert.equal(typeof summary.income, "number");
    assert.equal(typeof summary.expense, "number");
    assert.equal(typeof summary.net, "number");
  });

  // --- 5.5 DB kiểm tra expense rows ---
  logStep("Kiểm tra DB: expense từ nhập kho");
  const expenseRows = await db.query.expenses.findMany({
    where: and(
      eq(expenses.organizationId, owner.organizationId),
      eq(expenses.categoryId, "stock_in"),
    ),
    columns: { id: true },
  });

  await check("Có ít nhất 1 expense cho nhập kho", () => {
    assert(expenseRows.length >= 1);
  });

  // --- 5.6 Dashboard Summary ---
  logStep("Gọi Dashboard summary API");
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const to = now.toISOString();

  const dashSummary = await request(
    "GET",
    `/api/v1/dashboard/summary?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&previousFrom=${encodeURIComponent(from)}&previousTo=${encodeURIComponent(to)}`,
    { headers: ownerH },
  );

  await check("Dashboard summary trả current + previous + cashflow", () => {
    assert(dashSummary.current);
    assert(dashSummary.previous);
    assert(dashSummary.cashflow);
    assert.equal(typeof dashSummary.current.revenue, "number");
    assert.equal(typeof dashSummary.current.orderCount, "number");
    assert.equal(typeof dashSummary.current.unitsSold, "number");
    assert.equal(typeof dashSummary.current.newCustomers, "number");
  });

  // --- 5.7 Dashboard chart ---
  logStep("Gọi Dashboard chart API");
  const dashChart = await request(
    "GET",
    `/api/v1/dashboard/chart?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    { headers: ownerH },
  );

  await check("Dashboard chart trả array với các cột cần thiết", () => {
    assert(Array.isArray(dashChart));
    if (dashChart.length > 0) {
      const row = dashChart[0];
      assert.equal(typeof row.date, "string");
      assert.equal(typeof row.revenue, "number");
      assert.equal(typeof row.profit, "number");
      assert.equal(typeof row.orders, "number");
    }
  });

  // --- 5.8 Top customers ---
  logStep("Gọi Dashboard top-customers API");
  const topCustomers = await request(
    "GET",
    `/api/v1/dashboard/top-customers?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    { headers: ownerH },
  );

  await check("Top customers trả array", () => {
    assert(Array.isArray(topCustomers));
  });

  // --- 5.9 Top products ---
  logStep("Gọi Dashboard top-products API");
  const topProducts = await request(
    "GET",
    `/api/v1/dashboard/top-products?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    { headers: ownerH },
  );

  await check("Top products trả array", () => {
    assert(Array.isArray(topProducts));
  });

  // --- 5.10 Stock risk ---
  logStep("Gọi Dashboard stock-risk API");
  const stockRisk = await request("GET", "/api/v1/dashboard/stock-risk", {
    headers: ownerH,
  });

  await check("Stock risk trả array", () => {
    assert(Array.isArray(stockRisk));
  });

  // --- 5.11 API Key lifecycle ---
  logStep("API Key: tạo → dùng → thu hồi → audit");
  const createdKey = await request("POST", "/api/v1/api-keys", {
    headers: ownerH,
    body: { name: `Flow-Key-${unique}` },
  });

  const externalRes = await requestRaw("GET", "/api/external/products", {
    headers: { "x-api-key": createdKey.rawKey },
  });

  await check("API key truy cập external endpoint thành công, có rate-limit headers", () => {
    assert.equal(externalRes.status, 200);
    assert.equal(externalRes.headers.get("x-ratelimit-limit"), "120");
  });

  await wait(150);

  await request("POST", `/api/v1/api-keys/${createdKey.id}/revoke`, {
    headers: ownerH,
  });

  const revokeAudit = await db.query.auditLogs.findMany({
    where: and(
      eq(auditLogs.organizationId, owner.organizationId),
      eq(auditLogs.action, "api_key.revoked"),
      eq(auditLogs.entityId, createdKey.id),
    ),
    columns: { id: true },
  });

  await check("Thu hồi API key ghi audit log", () => {
    assert.equal(revokeAudit.length, 1);
  });
}

// ====================================================================
// Main
// ====================================================================

async function main() {
  await startBackgroundWorkers();
  const server = app.listen(0);
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;

  console.log(`\nTrevo Five-Flow Integration Tests`);
  console.log(`Server: ${baseUrl}`);
  console.log(`Time:   ${new Date().toISOString()}`);

  try {
    await flow1_AuthAndPermissions();
    await flow2_ProductAndStock();
    await flow3_InternalOrder();
    await flow4_PublicOrderAndPayment();
    await flow5_CashflowAndDashboard();

    // --- Final report ---
    console.log(`\n${"=".repeat(64)}`);
    console.log(`  KẾT QUẢ`);
    console.log(`${"=".repeat(64)}`);
    console.log(`  Tổng:    ${stats.total}`);
    console.log(`  Passed:  ${stats.passed}`);
    console.log(`  Failed:  ${stats.failed}`);

    if (stats.errors.length > 0) {
      console.log(`\n  Lỗi chi tiết:`);
      for (const err of stats.errors) {
        console.log(`    • ${err}`);
      }
    }

    console.log();

    if (stats.failed > 0) {
      console.error("Five-flow integration tests FAILED");
      process.exit(1);
    } else {
      console.log("Five-flow integration tests PASSED ✓");
    }
  } finally {
    server.close();
    await stopBackgroundWorkers();
    await closeExternalRateLimitStore();
    await closeCacheConnection();
    await closeDb();
  }
}

main().catch((error) => {
  console.error("Five-flow integration tests crashed");
  console.error(error);
  process.exit(1);
});



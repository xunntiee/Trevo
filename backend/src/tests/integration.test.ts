import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { and, eq } from "drizzle-orm";
import { app } from "../app";
import { closeDb, db } from "../db";
import {
  apiKeys,
  auditLogs,
  expenses,
  incomes,
  member,
  orders,
  organization,
  user,
} from "../db/schema";

type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

async function main() {
  const server = app.listen(0);
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const ownerMembership = await ensureOwnerMembership();

    const org = await db.query.organization.findFirst({
      where: eq(organization.id, ownerMembership.organizationId),
      columns: { id: true },
    });
    assert(org, "Owner organization does not exist");

    const memberUserId = await ensureMemberUser(ownerMembership.organizationId);

    const ownerHeaders = {
      "x-organization-id": ownerMembership.organizationId,
      "x-user-id": ownerMembership.userId,
    };
    const memberHeaders = {
      "x-organization-id": ownerMembership.organizationId,
      "x-user-id": memberUserId,
    };

    const unique = Date.now().toString();

    const category = await request(baseUrl, "POST", "/api/v1/categories", {
      headers: ownerHeaders,
      body: {
        name: `IT-CAT-${unique}`,
        description: "integration category",
      },
    });
    const categoryId = category.id as string;

    const product = await request(baseUrl, "POST", "/api/v1/products", {
      headers: ownerHeaders,
      body: {
        name: `IT-PROD-${unique}`,
        categoryId,
        salePrice: 100000,
        costPrice: 50000,
        sku: `IT-SKU-${unique}`,
        unit: "item",
      },
    });
    const productId = product.id as string;
    assert.equal(product.currentStock, 0);

    const stockInTx = await request(baseUrl, "POST", "/api/v1/stocks/transactions", {
      headers: ownerHeaders,
      body: {
        productId,
        type: "in",
        quantity: 30,
        notes: "integration seed stock",
      },
    });
    assert(stockInTx.id);

    const qtyAfterIn = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyAfterIn.quantities[productId], 30);

    const productsAfterIn = await request(baseUrl, "GET", "/api/v1/products", {
      headers: ownerHeaders,
    });
    const stockedProduct = productsAfterIn.find(
      (item: { id: string; currentStock: number }) => item.id === productId
    );
    assert.equal(stockedProduct?.currentStock, 30);

    const customerMember = await request(baseUrl, "POST", "/api/v1/customers", {
      headers: memberHeaders,
      body: {
        name: `IT-CUST-MEMBER-${unique}`,
        phone: "0900000001",
      },
    });
    const customerOwner = await request(baseUrl, "POST", "/api/v1/customers", {
      headers: ownerHeaders,
      body: {
        name: `IT-CUST-OWNER-${unique}`,
        phone: "0900000002",
      },
    });
    assert(customerMember.id);
    assert(customerOwner.id);

    const memberCustomerList = await request(baseUrl, "GET", "/api/v1/customers", {
      headers: memberHeaders,
    });
    const ownerCustomerList = await request(baseUrl, "GET", "/api/v1/customers", {
      headers: ownerHeaders,
    });
    assert(memberCustomerList.length >= 1);
    assert(ownerCustomerList.length >= memberCustomerList.length);

    const workspaceMembers = await request(baseUrl, "GET", "/api/v1/workspace/members", {
      headers: ownerHeaders,
    });
    assert(workspaceMembers.length >= 2);

    const roleMember = await createMemberUser(ownerMembership.organizationId, "role");
    const roleMemberHeaders = {
      "x-organization-id": ownerMembership.organizationId,
      "x-user-id": roleMember.userId,
    };
    const apiRole = await request(baseUrl, "POST", "/api/v1/workspace/job-roles", {
      headers: ownerHeaders,
      body: {
        name: `IT-API-ROLE-${unique}`,
        description: "Can manage API keys only",
        permissions: {
          apiKey: {
            view: true,
            create: true,
            update: true,
          },
        },
      },
    });
    assert(apiRole.id);
    assert.equal(apiRole.enabledPermissionCount, 3);

    await request(
      baseUrl,
      "PATCH",
      `/api/v1/workspace/members/${roleMember.memberId}/profile`,
      {
        headers: ownerHeaders,
        body: {
          jobRoleId: apiRole.id,
        },
      }
    );

    const roleAccess = await request(baseUrl, "GET", "/api/v1/workspace/access", {
      headers: roleMemberHeaders,
    });
    assert.equal(roleAccess.source, "jobRole");
    assert.equal(roleAccess.permissions.apiKey.create, true);
    assert.equal(roleAccess.permissions.customer.view, false);

    const roleApiKey = await request(baseUrl, "POST", "/api/v1/api-keys", {
      headers: roleMemberHeaders,
      body: {
        name: `IT-ROLE-KEY-${unique}`,
      },
    });
    assert(roleApiKey.id);

    const roleCustomerForbidden = await requestRaw(baseUrl, "GET", "/api/v1/customers", {
      headers: roleMemberHeaders,
    });
    assert.equal(roleCustomerForbidden.status, 403);

    const memberOrder = await request(baseUrl, "POST", "/api/v1/orders", {
      headers: memberHeaders,
      body: {
        customerId: customerMember.id,
        items: [{ productId, quantity: 3 }],
        paymentMethod: "cash",
        notes: "integration member order",
      },
    });
    const memberOrderId = memberOrder.id as string;
    assert(memberOrderId);

    const invalidCompleteResponse = await requestRaw(
      baseUrl,
      "PATCH",
      `/api/v1/orders/${memberOrderId}/status`,
      {
        headers: memberHeaders,
        body: {
          status: "completed",
        },
      }
    );
    assert.equal(invalidCompleteResponse.status, 400);

    await request(baseUrl, "PATCH", `/api/v1/orders/${memberOrderId}/status`, {
      headers: memberHeaders,
      body: {
        shippingStatus: "shipping",
      },
    });

    const qtyAfterShip = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyAfterShip.quantities[productId], 27);

    const productsAfterShip = await request(baseUrl, "GET", "/api/v1/products", {
      headers: ownerHeaders,
    });
    const shippedProduct = productsAfterShip.find(
      (item: { id: string; currentStock: number }) => item.id === productId
    );
    assert.equal(shippedProduct?.currentStock, 27);

    const stockAuditRows = await db.query.auditLogs.findMany({
      where: and(
        eq(auditLogs.organizationId, ownerMembership.organizationId),
        eq(auditLogs.action, "stock.manual_adjustment"),
        eq(auditLogs.entityId, stockInTx.id)
      ),
      columns: { id: true },
    });
    assert.equal(stockAuditRows.length, 1);

    await request(baseUrl, "PATCH", `/api/v1/orders/${memberOrderId}/status`, {
      headers: memberHeaders,
      body: {
        paymentStatus: "paid",
      },
    });

    const incomeForOrder = await db.query.incomes.findMany({
      where: and(
        eq(incomes.referenceId, memberOrderId),
        eq(incomes.categoryId, "orders")
      ),
      columns: { id: true },
    });
    assert.equal(incomeForOrder.length, 1);

    const ownerOrder = await request(baseUrl, "POST", "/api/v1/orders", {
      headers: ownerHeaders,
      body: {
        customerId: customerOwner.id,
        items: [{ productId, quantity: 1 }],
        paymentMethod: "cash",
        notes: "integration owner order",
      },
    });
    const ownerOrderId = ownerOrder.id as string;
    assert(ownerOrderId);

    const memberOrderList = await request(baseUrl, "GET", "/api/v1/orders", {
      headers: memberHeaders,
    });
    const ownerOrderList = await request(baseUrl, "GET", "/api/v1/orders", {
      headers: ownerHeaders,
    });
    assert(memberOrderList.length >= 1);
    assert(ownerOrderList.length >= memberOrderList.length);

    const forbiddenResponse = await requestRaw(
      baseUrl,
      "PATCH",
      `/api/v1/orders/${ownerOrderId}/status`,
      {
        headers: memberHeaders,
        body: { shippingStatus: "shipping" },
      }
    );
    assert.equal(forbiddenResponse.status, 403);

    const syncIncome1 = await request(
      baseUrl,
      "POST",
      "/api/v1/cashflow/sync/orders-to-incomes",
      {
        headers: ownerHeaders,
      }
    );
    const syncIncome2 = await request(
      baseUrl,
      "POST",
      "/api/v1/cashflow/sync/orders-to-incomes",
      {
        headers: ownerHeaders,
      }
    );
    assert.equal(typeof syncIncome1.syncedCount, "number");
    assert.equal(syncIncome2.syncedCount, 0);

    const syncExpense1 = await request(
      baseUrl,
      "POST",
      "/api/v1/cashflow/sync/stock-in-to-expenses",
      {
        headers: ownerHeaders,
      }
    );
    const syncExpense2 = await request(
      baseUrl,
      "POST",
      "/api/v1/cashflow/sync/stock-in-to-expenses",
      {
        headers: ownerHeaders,
      }
    );
    assert.equal(typeof syncExpense1.syncedCount, "number");
    assert.equal(syncExpense2.syncedCount, 0);

    const summary = await request(baseUrl, "GET", "/api/v1/cashflow/summary", {
      headers: ownerHeaders,
    });
    assert.equal(typeof summary.income, "number");
    assert.equal(typeof summary.expense, "number");
    assert.equal(typeof summary.net, "number");

    const orderCount = await db.query.orders.findMany({
      where: eq(orders.organizationId, ownerMembership.organizationId),
      columns: { id: true },
    });
    assert(orderCount.length >= 2);

    const expenseRows = await db.query.expenses.findMany({
      where: and(
        eq(expenses.organizationId, ownerMembership.organizationId),
        eq(expenses.categoryId, "stock_in")
      ),
      columns: { id: true },
    });
    assert(expenseRows.length >= 1);

    const createdApiKey = await request(baseUrl, "POST", "/api/v1/api-keys", {
      headers: ownerHeaders,
      body: {
        name: `IT-KEY-${unique}`,
      },
    });
    assert(createdApiKey.id);
    assert(createdApiKey.rawKey);

    const externalProductsResponse = await requestRaw(
      baseUrl,
      "GET",
      "/api/external/products",
      {
        headers: {
          "x-api-key": createdApiKey.rawKey,
        },
      }
    );
    assert.equal(externalProductsResponse.status, 200);
    assert.equal(externalProductsResponse.headers.get("x-ratelimit-limit"), "120");
    assert.equal(externalProductsResponse.headers.get("x-ratelimit-remaining"), "119");

    await wait(150);

    const storedApiKey = await db.query.apiKeys.findFirst({
      where: and(
        eq(apiKeys.id, createdApiKey.id),
        eq(apiKeys.organizationId, ownerMembership.organizationId)
      ),
      columns: {
        id: true,
        lastUsedAt: true,
      },
    });
    assert(storedApiKey);
    assert.notEqual(storedApiKey.lastUsedAt, null);

    await request(baseUrl, "POST", `/api/v1/api-keys/${createdApiKey.id}/revoke`, {
      headers: ownerHeaders,
    });

    const apiKeyAuditRows = await db.query.auditLogs.findMany({
      where: and(
        eq(auditLogs.organizationId, ownerMembership.organizationId),
        eq(auditLogs.action, "api_key.revoked"),
        eq(auditLogs.entityId, createdApiKey.id)
      ),
      columns: { id: true },
    });
    assert.equal(apiKeyAuditRows.length, 1);

    console.log("Integration tests passed");
  } finally {
    server.close();
    await closeDb();
  }
}

async function ensureOwnerMembership() {
  const existing = await db.query.member.findFirst({
    where: eq(member.role, "owner"),
    columns: { id: true, organizationId: true, userId: true },
  });

  if (existing) {
    return existing;
  }

  const userId = `it-owner-${randomUUID()}`;
  const organizationId = `it-org-${randomUUID()}`;
  const memberId = `it-owner-row-${randomUUID()}`;
  const now = new Date();

  await db.insert(user).values({
    id: userId,
    name: "Integration Owner",
    email: `${userId}@example.com`,
    emailVerified: true,
    image: null,
    createdAt: now,
    updatedAt: now,
  });

  await db.insert(organization).values({
    id: organizationId,
    name: "Integration Test Org",
    slug: null,
    logo: null,
    createdAt: now,
    metadata: null,
  });

  await db.insert(member).values({
    id: memberId,
    organizationId,
    userId,
    role: "owner",
    createdAt: now,
  });

  return {
    id: memberId,
    organizationId,
    userId,
  };
}

async function ensureMemberUser(organizationId: string) {
  const existing = await db.query.member.findFirst({
    where: and(eq(member.organizationId, organizationId), eq(member.role, "member")),
    columns: { userId: true },
  });
  if (existing) {
    return existing.userId;
  }

  const userId = `it-member-${randomUUID()}`;
  await db.insert(user).values({
    id: userId,
    name: "Integration Member",
    email: `${userId}@example.com`,
    emailVerified: true,
    image: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  await db.insert(member).values({
    id: `it-member-row-${randomUUID()}`,
    organizationId,
    userId,
    role: "member",
    createdAt: new Date(),
  });

  return userId;
}

async function createMemberUser(
  organizationId: string,
  label: string
) {
  const userId = `it-member-${label}-${randomUUID()}`;
  const memberId = `it-member-row-${label}-${randomUUID()}`;
  await db.insert(user).values({
    id: userId,
    name: `Integration Member ${label}`,
    email: `${userId}@example.com`,
    emailVerified: true,
    image: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  await db.insert(member).values({
    id: memberId,
    organizationId,
    userId,
    role: "member",
    createdAt: new Date(),
  });

  return {
    memberId,
    userId,
  };
}

async function request(
  baseUrl: string,
  method: HttpMethod,
  path: string,
  options?: {
    headers?: Record<string, string>;
    body?: unknown;
  }
) {
  const response = await requestRaw(baseUrl, method, path, options);
  if (!response.ok) {
    throw new Error(
      `${method} ${path} failed: ${response.status} ${JSON.stringify(response.data)}`
    );
  }
  return response.data;
}

async function requestRaw(
  baseUrl: string,
  method: HttpMethod,
  path: string,
  options?: {
    headers?: Record<string, string>;
    body?: unknown;
  }
) {
  const headers = {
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

async function wait(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

main().catch((error) => {
  console.error("Integration tests failed");
  console.error(error);
  process.exit(1);
});

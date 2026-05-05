import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { and, eq } from "drizzle-orm";
import { app } from "../app";
import { closeDb, db } from "../db";
import { expenses, incomes, member, orders, organization, user } from "../db/schema";

type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

async function main() {
  const server = app.listen(0);
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const ownerMembership = await db.query.member.findFirst({
      where: eq(member.role, "owner"),
      columns: { id: true, organizationId: true, userId: true },
    });
    assert(ownerMembership, "No owner membership found in database");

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
    const categoryId = category.data.id as string;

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
    const productId = product.data.id as string;

    await request(baseUrl, "POST", "/api/v1/stocks/transactions", {
      headers: ownerHeaders,
      body: {
        productId,
        type: "in",
        quantity: 30,
        notes: "integration seed stock",
      },
    });

    const qtyAfterIn = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyAfterIn.quantities[productId], 30);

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
    assert(customerMember.data.id);
    assert(customerOwner.data.id);

    const memberCustomerList = await request(baseUrl, "GET", "/api/v1/customers", {
      headers: memberHeaders,
    });
    const ownerCustomerList = await request(baseUrl, "GET", "/api/v1/customers", {
      headers: ownerHeaders,
    });
    assert(memberCustomerList.data.length >= 1);
    assert(ownerCustomerList.data.length >= memberCustomerList.data.length);

    const workspaceMembers = await request(baseUrl, "GET", "/api/v1/workspace/members", {
      headers: ownerHeaders,
    });
    assert(workspaceMembers.data.length >= 2);

    const memberOrder = await request(baseUrl, "POST", "/api/v1/orders", {
      headers: memberHeaders,
      body: {
        customerId: customerMember.data.id,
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
        customerId: customerOwner.data.id,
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
    assert(memberOrderList.data.length >= 1);
    assert(ownerOrderList.data.length >= memberOrderList.data.length);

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

    console.log("Integration tests passed");
  } finally {
    server.close();
    await closeDb();
  }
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
  return {
    ok: response.ok,
    status: response.status,
    data,
  };
}

main().catch((error) => {
  console.error("Integration tests failed");
  console.error(error);
  process.exit(1);
});

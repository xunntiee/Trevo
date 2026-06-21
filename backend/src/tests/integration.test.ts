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
import { startBackgroundWorkers, stopBackgroundWorkers } from "../jobs/worker";
import { expireStalePublicOrdersService } from "../modules/public-order/public-order.service";
import {
  apiKeys,
  auditLogs,
  expenses,
  incomes,
  loyaltyLedger,
  member,
  orders,
  payables,
  paymentEvents,
  organization,
  paymentTransactions,
  promotions,
  receivables,
  stockTransactions,
} from "../db/schema";

env.SEPAY_BANK_CODE ||= "MBBank";
env.SEPAY_BANK_ACCOUNT ||= "0123456789";
env.SEPAY_ACCOUNT_NAME ||= "TREVO TEST";
env.SEPAY_QR_TEMPLATE ||= "compact";
env.SEPAY_WEBHOOK_API_KEY ||= "sepay-test-webhook-key";
env.LOYALTY_ENABLED = true;

type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";
type AuthenticatedUser = {
  cookieHeader: string;
  userId: string;
};
type AuthenticatedMember = AuthenticatedUser & {
  organizationId: string;
  memberId: string;
};

async function main() {
  await startBackgroundWorkers();
  const server = app.listen(0);
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const ownerMembership = await createAuthenticatedOwner(baseUrl);
    const unique = Date.now().toString();
    const orgSlug = await ensureOrganizationSlug(ownerMembership.organizationId, unique);

    const org = await db.query.organization.findFirst({
      where: eq(organization.id, ownerMembership.organizationId),
      columns: { id: true },
    });
    assert(org, "Owner organization does not exist");

    const memberAccount = await createAuthenticatedMember(baseUrl, ownerMembership.organizationId, "default");

    const ownerHeaders = buildInternalApiHeaders(ownerMembership);
    const memberHeaders = buildInternalApiHeaders(memberAccount);

    const category = await request(baseUrl, "POST", "/api/v1/categories", {
      headers: ownerHeaders,
      body: {
        name: `IT-CAT-${unique}`,
        description: "integration category",
      },
    });
    const categoryId = category.id as string;

    const supplier = await request(baseUrl, "POST", "/api/v1/suppliers", {
      headers: ownerHeaders,
      body: {
        code: `IT-SUP-${unique}`,
        name: `IT Supplier ${unique}`,
        phone: "0900000099",
      },
    });
    const supplierId = supplier.id as string;

    const product = await request(baseUrl, "POST", "/api/v1/products", {
      headers: ownerHeaders,
      body: {
        name: `IT-PROD-${unique}`,
        categoryId,
        supplierRef: supplierId,
        salePrice: 100000,
        costPrice: 50000,
        sku: `IT-SKU-${unique}`,
        unit: "item",
      },
    });
    const productId = product.id as string;
    assert.equal(product.currentStock, 0);

    const stockInMissingSupplier = await requestRaw(baseUrl, "POST", "/api/v1/stocks/transactions", {
      headers: ownerHeaders,
      body: {
        productId,
        type: "in",
        quantity: 30,
        notes: "integration stock without supplier",
      },
    });
    assert.equal(stockInMissingSupplier.status, 400);

    const stockInTx = await request(baseUrl, "POST", "/api/v1/stocks/transactions", {
      headers: ownerHeaders,
      body: {
        productId,
        supplierId,
        type: "in",
        quantity: 30,
        notes: "integration seed stock",
      },
    });
    assert(stockInTx.id);
    assert.equal(stockInTx.supplierId, supplierId);

    const supplierTransactions = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/transactions?productId=${productId}&supplierId=${supplierId}`,
      { headers: ownerHeaders }
    );
    assert.equal(supplierTransactions.length, 1);
    assert.equal(supplierTransactions[0]?.supplierId, supplierId);

    const supplierDetail = await request(baseUrl, "GET", `/api/v1/suppliers/${supplierId}`, {
      headers: ownerHeaders,
    });
    assert.equal(supplierDetail.activeProductCount, 1);
    assert.equal(supplierDetail.stockSummary.stockInCount, 1);
    assert.equal(supplierDetail.stockSummary.stockInQuantity, 30);
    assert.equal(supplierDetail.linkedProducts.length, 1);
    assert.equal(supplierDetail.recentStockTransactions.length, 1);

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

    const purchaseOrderProduct = await request(baseUrl, "POST", "/api/v1/products", {
      headers: ownerHeaders,
      body: {
        name: `IT-PO-PROD-${unique}`,
        categoryId,
        supplierRef: supplierId,
        salePrice: 180000,
        costPrice: 47000,
        sku: `IT-PO-SKU-${unique}`,
        unit: "item",
      },
    });
    const purchaseOrderProductId = purchaseOrderProduct.id as string;
    assert.equal(purchaseOrderProduct.currentStock, 0);

    const purchaseOrderDraft = await request(baseUrl, "POST", "/api/v1/purchase-orders", {
      headers: ownerHeaders,
      body: {
        supplierId,
        notes: "integration purchase order",
        items: [
          {
            productId: purchaseOrderProductId,
            quantity: 12,
            unitCost: 47000,
          },
        ],
      },
    });
    assert.equal(purchaseOrderDraft.status, "draft");
    assert.equal(purchaseOrderDraft.itemCount, 1);
    assert.equal(purchaseOrderDraft.totalCost, 564000);

    const purchaseOrderDetail = await request(
      baseUrl,
      "GET",
      `/api/v1/purchase-orders/${purchaseOrderDraft.id}`,
      {
        headers: ownerHeaders,
      }
    );
    assert.equal(purchaseOrderDetail.status, "draft");
    assert.equal(purchaseOrderDetail.supplier.id, supplierId);
    assert.equal(purchaseOrderDetail.items.length, 1);
    assert.equal(purchaseOrderDetail.items[0]?.productId, purchaseOrderProductId);
    assert.equal(purchaseOrderDetail.items[0]?.receivedQuantity, 0);
    assert.equal(purchaseOrderDetail.items[0]?.pendingQuantity, 12);

    const cancelledPurchaseOrder = await request(baseUrl, "POST", "/api/v1/purchase-orders", {
      headers: ownerHeaders,
      body: {
        supplierId,
        notes: "integration cancelled purchase order",
        items: [
          {
            productId: purchaseOrderProductId,
            quantity: 2,
            unitCost: 45000,
          },
        ],
      },
    });
    const orderedCancelledPurchaseOrder = await request(
      baseUrl,
      "POST",
      `/api/v1/purchase-orders/${cancelledPurchaseOrder.id}/order`,
      {
        headers: ownerHeaders,
      }
    );
    assert.equal(orderedCancelledPurchaseOrder.status, "ordered");
    const cancelledPurchaseOrderDetail = await request(
      baseUrl,
      "POST",
      `/api/v1/purchase-orders/${cancelledPurchaseOrder.id}/cancel`,
      {
        headers: ownerHeaders,
      }
    );
    assert.equal(cancelledPurchaseOrderDetail.status, "cancelled");
    assert.notEqual(cancelledPurchaseOrderDetail.cancelledAt, null);

    const orderedPurchaseOrder = await request(
      baseUrl,
      "POST",
      `/api/v1/purchase-orders/${purchaseOrderDraft.id}/order`,
      {
        headers: ownerHeaders,
      }
    );
    assert.equal(orderedPurchaseOrder.status, "ordered");
    assert.notEqual(orderedPurchaseOrder.orderedAt, null);

    const partiallyReceivedPurchaseOrder = await request(
      baseUrl,
      "POST",
      `/api/v1/purchase-orders/${purchaseOrderDraft.id}/receive`,
      {
        headers: ownerHeaders,
        body: {
          items: [
            {
              itemId: purchaseOrderDetail.items[0].id,
              quantity: 5,
            },
          ],
        },
      }
    );
    assert.equal(partiallyReceivedPurchaseOrder.status, "partially_received");
    assert.equal(partiallyReceivedPurchaseOrder.totalReceivedQuantity, 5);
    assert.equal(partiallyReceivedPurchaseOrder.pendingQuantity, 7);
    assert.equal(partiallyReceivedPurchaseOrder.receivedAt, null);
    assert.equal(partiallyReceivedPurchaseOrder.expenseRecord?.amount, 235000);

    const supplierDetailAfterPartialReceive = await request(
      baseUrl,
      "GET",
      `/api/v1/suppliers/${supplierId}`,
      {
        headers: ownerHeaders,
      }
    );
    assert.equal(
      Number(supplierDetailAfterPartialReceive.payableSummary?.totalPayable ?? 0),
      235000
    );
    assert.equal(
      Number(supplierDetailAfterPartialReceive.payableSummary?.openPayableCount ?? 0),
      1
    );

    const partialPayableRows = await db.query.payables.findMany({
      where: and(
        eq(payables.organizationId, ownerMembership.organizationId),
        eq(payables.purchaseOrderId, purchaseOrderDraft.id)
      ),
      columns: {
        totalAmount: true,
        outstandingAmount: true,
        paidAmount: true,
        status: true,
      },
    });
    assert.equal(partialPayableRows.length, 1);
    assert.equal(Number(partialPayableRows[0]?.totalAmount ?? 0), 235000);
    assert.equal(Number(partialPayableRows[0]?.outstandingAmount ?? 0), 235000);
    assert.equal(Number(partialPayableRows[0]?.paidAmount ?? 0), 0);
    assert.equal(partialPayableRows[0]?.status, "unpaid");

    const receivedPurchaseOrder = await request(
      baseUrl,
      "POST",
      `/api/v1/purchase-orders/${purchaseOrderDraft.id}/receive`,
      {
        headers: ownerHeaders,
        body: {
          items: [
            {
              itemId: purchaseOrderDetail.items[0].id,
              quantity: 7,
            },
          ],
        },
      }
    );
    assert.equal(receivedPurchaseOrder.status, "received");
    assert.notEqual(receivedPurchaseOrder.receivedAt, null);
    assert.equal(receivedPurchaseOrder.totalReceivedQuantity, 12);
    assert.equal(receivedPurchaseOrder.expenseRecord?.amount, 564000);

    const supplierDetailAfterFullReceive = await request(
      baseUrl,
      "GET",
      `/api/v1/suppliers/${supplierId}`,
      {
        headers: ownerHeaders,
      }
    );
    assert.equal(
      Number(supplierDetailAfterFullReceive.payableSummary?.totalPayable ?? 0),
      564000
    );
    assert.equal(
      Number(supplierDetailAfterFullReceive.payableSummary?.openPayableCount ?? 0),
      1
    );

    const purchaseOrderStock = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${purchaseOrderProductId}`,
      { headers: ownerHeaders }
    );
    assert.equal(purchaseOrderStock.quantities[purchaseOrderProductId], 12);

    const purchaseOrderStockRows = await db.query.stockTransactions.findMany({
      where: and(
        eq(stockTransactions.organizationId, ownerMembership.organizationId),
        eq(stockTransactions.referenceType, "purchase_order"),
        eq(stockTransactions.referenceId, purchaseOrderDraft.id)
      ),
      columns: {
        id: true,
        supplierId: true,
        quantity: true,
        type: true,
      },
    });
    assert.equal(purchaseOrderStockRows.length, 2);
    assert.equal(
      purchaseOrderStockRows.every((row) => row.supplierId === supplierId),
      true
    );
    assert.equal(
      purchaseOrderStockRows.reduce((sum, row) => sum + row.quantity, 0),
      12
    );
    assert.equal(
      purchaseOrderStockRows.every((row) => row.type === "in"),
      true
    );

    const purchaseOrderExpenseRows = await db.query.expenses.findMany({
      where: and(
        eq(expenses.organizationId, ownerMembership.organizationId),
        eq(expenses.categoryId, "stock_in"),
        eq(expenses.referenceId, purchaseOrderDraft.id)
      ),
      columns: {
        id: true,
        amount: true,
      },
    });
    assert.equal(purchaseOrderExpenseRows.length, 1);
    assert.equal(purchaseOrderExpenseRows[0]?.amount, 564000);

    const supplierDetailAfterPurchaseOrder = await request(
      baseUrl,
      "GET",
      `/api/v1/suppliers/${supplierId}`,
      {
        headers: ownerHeaders,
      }
    );
    assert.equal(supplierDetailAfterPurchaseOrder.activeProductCount, 2);
    assert.equal(supplierDetailAfterPurchaseOrder.stockSummary.stockInCount, 3);
    assert.equal(supplierDetailAfterPurchaseOrder.stockSummary.stockInQuantity, 42);
    assert.equal(supplierDetailAfterPurchaseOrder.linkedProducts.length, 2);
    assert.equal(supplierDetailAfterPurchaseOrder.recentStockTransactions.length >= 3, true);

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

    const loyaltyManualUpdate = await requestRaw(
      baseUrl,
      "PATCH",
      `/api/v1/customers/${customerOwner.id}`,
      {
        headers: ownerHeaders,
        body: {
          loyaltyTier: "Gold",
          loyaltyPoints: 999,
        },
      }
    );
    assert.equal(loyaltyManualUpdate.status, 400);

    const promotion = await request(baseUrl, "POST", "/api/v1/promotions", {
      headers: ownerHeaders,
      body: {
        code: `ITPROMO-${unique}`,
        name: `Integration Promo ${unique}`,
        discountType: "fixed",
        discountValue: 10000,
        minOrderSubtotal: 50000,
      },
    });

    const promotedOrder = await request(baseUrl, "POST", "/api/v1/orders", {
      headers: ownerHeaders,
      body: {
        customerId: customerOwner.id,
        promotionCode: promotion.code,
        items: [{ productId, quantity: 1 }],
        paymentMethod: "cash",
        notes: "integration promotion order",
      },
    });
    assert.equal(promotedOrder.promotionCode, promotion.code);

    const promotionAfterCreate = await db.query.promotions.findFirst({
      where: and(
        eq(promotions.organizationId, ownerMembership.organizationId),
        eq(promotions.id, promotion.id)
      ),
      columns: {
        usedCount: true,
      },
    });
    assert.equal(promotionAfterCreate?.usedCount, 1);

    await request(baseUrl, "PATCH", `/api/v1/orders/${promotedOrder.id}/status`, {
      headers: ownerHeaders,
      body: {
        status: "cancelled",
      },
    });

    const promotionAfterCancel = await db.query.promotions.findFirst({
      where: and(
        eq(promotions.organizationId, ownerMembership.organizationId),
        eq(promotions.id, promotion.id)
      ),
      columns: {
        usedCount: true,
      },
    });
    assert.equal(promotionAfterCancel?.usedCount, 0);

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

    const spoofedOwnerAttempt = await requestRaw(baseUrl, "POST", "/api/v1/api-keys", {
      headers: {
        ...memberHeaders,
        "x-user-id": ownerMembership.userId,
      },
      body: {
        name: `IT-SPOOF-${unique}`,
      },
    });
    assert.equal(spoofedOwnerAttempt.status, 403);

    const foreignOwnerMembership = await createAuthenticatedOwner(baseUrl);
    const crossOrgAttempt = await requestRaw(baseUrl, "GET", "/api/v1/customers", {
      headers: {
        ...ownerHeaders,
        "x-organization-id": foreignOwnerMembership.organizationId,
      },
    });
    assert.equal(crossOrgAttempt.status, 403);

    const roleMember = await createAuthenticatedMember(baseUrl, ownerMembership.organizationId, "role");
    const roleMemberHeaders = buildInternalApiHeaders(roleMember);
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
    const memberOrderTotal = Number(memberOrder.total ?? 0);
    assert(memberOrderId);

    const customerDetailAfterPendingOrder = await request(
      baseUrl,
      "GET",
      `/api/v1/customers/${customerMember.id}`,
      { headers: memberHeaders }
    );
    assert.equal(
      Number(customerDetailAfterPendingOrder.receivableSummary?.totalReceivable ?? 0),
      memberOrderTotal
    );
    assert.equal(
      Number(customerDetailAfterPendingOrder.receivableSummary?.openReceivableCount ?? 0),
      1
    );
    assert.equal(
      Number(customerDetailAfterPendingOrder.customer?.currentDebt ?? 0),
      memberOrderTotal
    );

    const pendingReceivableRows = await db.query.receivables.findMany({
      where: and(
        eq(receivables.organizationId, ownerMembership.organizationId),
        eq(receivables.orderId, memberOrderId)
      ),
      columns: {
        totalAmount: true,
        outstandingAmount: true,
        paidAmount: true,
        status: true,
      },
    });
    assert.equal(pendingReceivableRows.length, 1);
    assert.equal(Number(pendingReceivableRows[0]?.totalAmount ?? 0), memberOrderTotal);
    assert.equal(
      Number(pendingReceivableRows[0]?.outstandingAmount ?? 0),
      memberOrderTotal
    );
    assert.equal(Number(pendingReceivableRows[0]?.paidAmount ?? 0), 0);
    assert.equal(pendingReceivableRows[0]?.status, "unpaid");

    const qtyAfterCreate = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyAfterCreate.quantities[productId], 27);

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

    const memberCustomerDetail = await request(
      baseUrl,
      "GET",
      `/api/v1/customers/${customerMember.id}`,
      { headers: memberHeaders }
    );
    assert.equal(Number(memberCustomerDetail.receivableSummary?.totalReceivable ?? 0), 0);
    assert.equal(Number(memberCustomerDetail.receivableSummary?.openReceivableCount ?? 0), 0);
    assert.equal(Number(memberCustomerDetail.customer?.currentDebt ?? 0), 0);
    assert(memberCustomerDetail.loyaltyEntries.length >= 1);
    assert.equal(memberCustomerDetail.loyaltyEntries[0]?.referenceId, memberOrderId);
    assert.equal(memberCustomerDetail.loyaltyEntries[0]?.referenceType, "order");

    const paidReceivableRows = await db.query.receivables.findMany({
      where: and(
        eq(receivables.organizationId, ownerMembership.organizationId),
        eq(receivables.orderId, memberOrderId)
      ),
      columns: {
        totalAmount: true,
        outstandingAmount: true,
        paidAmount: true,
        status: true,
      },
    });
    assert.equal(paidReceivableRows.length, 1);
    assert.equal(Number(paidReceivableRows[0]?.totalAmount ?? 0), memberOrderTotal);
    assert.equal(Number(paidReceivableRows[0]?.outstandingAmount ?? 0), 0);
    assert.equal(Number(paidReceivableRows[0]?.paidAmount ?? 0), memberOrderTotal);
    assert.equal(paidReceivableRows[0]?.status, "paid");

    const memberCustomerLedgerRows = await db.query.loyaltyLedger.findMany({
      where: and(
        eq(loyaltyLedger.organizationId, ownerMembership.organizationId),
        eq(loyaltyLedger.customerId, customerMember.id)
      ),
      columns: {
        points: true,
        balanceAfter: true,
        referenceId: true,
      },
    });
    assert.equal(memberCustomerLedgerRows.length, 1);
    assert.equal(memberCustomerLedgerRows[0]?.referenceId, memberOrderId);
    assert(Number(memberCustomerLedgerRows[0]?.points ?? 0) > 0);
    assert.equal(
      Number(memberCustomerLedgerRows[0]?.balanceAfter ?? 0),
      Number(memberCustomerLedgerRows[0]?.points ?? 0)
    );

    const redeemPoints = Math.min(
      5,
      Number(memberCustomerDetail.customer?.loyaltyPoints ?? 0)
    );
    assert(redeemPoints > 0);

    const redeemResult = await request(
      baseUrl,
      "POST",
      `/api/v1/customers/${customerMember.id}/loyalty/redeem`,
      {
        headers: memberHeaders,
        body: {
          points: redeemPoints,
          note: "Doi diem loyalty integration",
        },
      }
    );
    assert.equal(
      Number(redeemResult.customer?.loyaltyPoints ?? 0),
      Number(memberCustomerDetail.customer?.loyaltyPoints ?? 0) - redeemPoints
    );
    assert.equal(redeemResult.loyaltyEntry?.entryType, "redeem");
    assert.equal(Number(redeemResult.loyaltyEntry?.points ?? 0), -redeemPoints);

    const memberCustomerAfterRedeem = await request(
      baseUrl,
      "GET",
      `/api/v1/customers/${customerMember.id}`,
      { headers: memberHeaders }
    );
    assert.equal(memberCustomerAfterRedeem.loyaltyEntries[0]?.entryType, "redeem");
    assert.equal(
      Number(memberCustomerAfterRedeem.customer?.loyaltyPoints ?? 0),
      Number(memberCustomerDetail.customer?.loyaltyPoints ?? 0) - redeemPoints
    );

    const overRedeemAttempt = await requestRaw(
      baseUrl,
      "POST",
      `/api/v1/customers/${customerMember.id}/loyalty/redeem`,
      {
        headers: memberHeaders,
        body: {
          points: 10_000,
        },
      }
    );
    assert.equal(overRedeemAttempt.status, 400);

    const gatewayOrder = await request(baseUrl, "POST", "/api/v1/orders", {
      headers: memberHeaders,
      body: {
        customerId: customerMember.id,
        items: [{ productId, quantity: 1 }],
        paymentMethod: "gateway",
        notes: "integration gateway pos order",
      },
    });
    const gatewayOrderId = gatewayOrder.id as string;
    assert(gatewayOrderId);

    const gatewayPaymentInit = await request(
      baseUrl,
      "POST",
      `/api/v1/orders/${gatewayOrderId}/payment/init`,
      { headers: memberHeaders }
    );
    assert.equal(typeof gatewayPaymentInit.paymentToken, "string");
    assert.equal(typeof gatewayPaymentInit.providerTransactionId, "string");
    assert.equal(typeof gatewayPaymentInit.paymentUrl, "string");

    await request(baseUrl, "POST", "/api/public/payments/demo-callback", {
      body: {
        paymentToken: gatewayPaymentInit.paymentToken,
        providerTransactionId: gatewayPaymentInit.providerTransactionId,
        status: "paid",
      },
    });

    const paidGatewayOrder = await request(baseUrl, "GET", `/api/v1/orders/${gatewayOrderId}`, {
      headers: memberHeaders,
    });
    assert.equal(paidGatewayOrder.paymentStatus, "paid");
    assert.equal(paidGatewayOrder.status, "confirmed");
    assert.equal(paidGatewayOrder.paymentMethod, "gateway");

    await request(baseUrl, "PATCH", `/api/v1/orders/${gatewayOrderId}/status`, {
      headers: memberHeaders,
      body: {
        status: "cancelled",
      },
    });

    const qtyAfterGatewayCancel = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyAfterGatewayCancel.quantities[productId], 27);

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

    const qtyAfterOwnerOrder = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyAfterOwnerOrder.quantities[productId], 26);

    await request(baseUrl, "PATCH", `/api/v1/orders/${ownerOrderId}/status`, {
      headers: ownerHeaders,
      body: {
        status: "cancelled",
      },
    });

    const qtyAfterOwnerCancel = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyAfterOwnerCancel.quantities[productId], 27);

    const returnProduct = await request(baseUrl, "POST", "/api/v1/products", {
      headers: ownerHeaders,
      body: {
        name: `IT-RETURN-${unique}`,
        categoryId,
        supplierRef: supplierId,
        salePrice: 90000,
        costPrice: 55000,
        sku: `IT-RETURN-${unique}`,
        unit: "cai",
      },
    });

    await request(baseUrl, "POST", "/api/v1/stocks/transactions", {
      headers: ownerHeaders,
      body: {
        productId: returnProduct.id,
        type: "in",
        quantity: 3,
        supplierId,
        notes: "return-flow seed stock",
      },
    });

    const qtyBeforeReturnOrder = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${returnProduct.id}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyBeforeReturnOrder.quantities[returnProduct.id], 3);

    const returnOrderDraft = await request(baseUrl, "POST", "/api/v1/orders", {
      headers: ownerHeaders,
      body: {
        paymentMethod: "cash",
        recipientName: "Return Guest",
        items: [{ productId: returnProduct.id, quantity: 1 }],
        notes: "integration return order",
      },
    });

    await request(baseUrl, "PATCH", `/api/v1/orders/${returnOrderDraft.id}/status`, {
      headers: ownerHeaders,
      body: {
        paymentStatus: "paid",
      },
    });

    const returnedOrder = await request(baseUrl, "POST", `/api/v1/orders/${returnOrderDraft.id}/return`, {
      headers: ownerHeaders,
      body: {
        reason: "Khach tra hang do loi giao sai",
      },
    });
    assert.equal(returnedOrder.shippingStatus, "returned");
    assert.equal(returnedOrder.paymentStatus, "refunded");
    assert.equal(returnedOrder.refundReason, "Khach tra hang do loi giao sai");

    const qtyAfterReturnOrder = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${returnProduct.id}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyAfterReturnOrder.quantities[returnProduct.id], 3);

    const refundExpenseRows = await db.query.expenses.findMany({
      where: and(
        eq(expenses.organizationId, ownerMembership.organizationId),
        eq(expenses.referenceId, returnOrderDraft.id),
        eq(expenses.categoryId, "refund")
      ),
      columns: {
        amount: true,
      },
    });
    assert.equal(refundExpenseRows.length, 1);
    assert.equal(refundExpenseRows[0]?.amount, returnedOrder.total);

    await db
      .update(organization)
      .set({
        metadata: JSON.stringify({
          payment: {
            provider: "sepay",
          },
        }),
      })
      .where(eq(organization.id, ownerMembership.organizationId));

    const publicOrder = await request(baseUrl, "POST", `/api/public/${orgSlug}/orders`, {
      body: {
        customerName: `Public Buyer ${unique}`,
        customerPhone: "0900000099",
        customerAddress: "Ho Chi Minh City",
        items: [{ productId, quantity: 2 }],
      },
    });
    assert(publicOrder.id);

    const qtyAfterPublicOrder = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyAfterPublicOrder.quantities[productId], 25);

    const publicPaymentInit = await request(
      baseUrl,
      "POST",
      `/api/public/${orgSlug}/orders/${publicOrder.id}/payment/init`
    );
    assert.equal(typeof publicPaymentInit.paymentToken, "string");
    assert.equal(typeof publicPaymentInit.providerTransactionId, "string");

    await request(baseUrl, "POST", "/api/public/payments/demo-callback", {
      body: {
        paymentToken: publicPaymentInit.paymentToken,
        providerTransactionId: publicPaymentInit.providerTransactionId,
        status: "failed",
      },
    });

    const publicOrderStatus = await request(
      baseUrl,
      "GET",
      `/api/public/${orgSlug}/orders/${publicOrder.id}/status`
    );
    assert.equal(publicOrderStatus.paymentStatus, "failed");
    assert.equal(publicOrderStatus.status, "cancelled");
    assert.equal(publicOrderStatus.shippingStatus, "cancelled");

    const qtyAfterPublicFailure = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyAfterPublicFailure.quantities[productId], 27);

    const failedPaymentTx = await db.query.paymentTransactions.findFirst({
      where: and(
        eq(paymentTransactions.orderId, publicOrder.id),
        eq(paymentTransactions.providerTransactionId, publicPaymentInit.providerTransactionId)
      ),
      columns: {
        id: true,
        status: true,
        failedAt: true,
      },
    });
    assert(failedPaymentTx);
    assert.equal(failedPaymentTx.status, "failed");
    assert.notEqual(failedPaymentTx.failedAt, null);

    await request(baseUrl, "POST", "/api/public/payments/demo-callback", {
      body: {
        paymentToken: publicPaymentInit.paymentToken,
        providerTransactionId: publicPaymentInit.providerTransactionId,
        status: "failed",
      },
    });

    const qtyAfterDuplicatePublicFailure = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyAfterDuplicatePublicFailure.quantities[productId], 27);

    const publicOrderStockRows = await db.query.stockTransactions.findMany({
      where: and(
        eq(stockTransactions.referenceType, "order"),
        eq(stockTransactions.referenceId, publicOrder.id)
      ),
      columns: {
        type: true,
      },
    });
    assert.equal(publicOrderStockRows.length, 0);

    const paidPublicOrder = await request(baseUrl, "POST", `/api/public/${orgSlug}/orders`, {
      body: {
        customerName: `Public Paid Buyer ${unique}`,
        customerPhone: "0900000088",
        customerAddress: "Ho Chi Minh City",
        items: [{ productId, quantity: 1 }],
      },
    });
    assert(paidPublicOrder.id);

    const qtyAfterPaidPublicOrder = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyAfterPaidPublicOrder.quantities[productId], 26);

    const paidPaymentInit = await request(
      baseUrl,
      "POST",
      `/api/public/${orgSlug}/orders/${paidPublicOrder.id}/payment/init`
    );
    assert.equal(typeof paidPaymentInit.paymentToken, "string");
    assert.equal(typeof paidPaymentInit.providerTransactionId, "string");

    await request(baseUrl, "POST", "/api/public/payments/demo-callback", {
      body: {
        paymentToken: paidPaymentInit.paymentToken,
        providerTransactionId: paidPaymentInit.providerTransactionId,
        status: "paid",
      },
    });

    await request(baseUrl, "POST", "/api/public/payments/demo-callback", {
      body: {
        paymentToken: paidPaymentInit.paymentToken,
        providerTransactionId: paidPaymentInit.providerTransactionId,
        status: "paid",
      },
    });

    const paidPublicOrderStatus = await request(
      baseUrl,
      "GET",
      `/api/public/${orgSlug}/orders/${paidPublicOrder.id}/status`
    );
    assert.equal(paidPublicOrderStatus.paymentStatus, "paid");
    assert.equal(paidPublicOrderStatus.status, "confirmed");
    assert.equal(paidPublicOrderStatus.shippingStatus, "pending");

    const qtyAfterPaidCallbackReplay = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyAfterPaidCallbackReplay.quantities[productId], 26);

    await waitFor(async () => {
      await processPendingPaymentEventsForOrder(paidPublicOrder.id);
      const paidOrderIncomes = await db.query.incomes.findMany({
        where: and(eq(incomes.referenceId, paidPublicOrder.id), eq(incomes.categoryId, "orders")),
        columns: { id: true },
      });
      return paidOrderIncomes.length === 1;
    });

    const paidOrderIncomes = await db.query.incomes.findMany({
      where: and(eq(incomes.referenceId, paidPublicOrder.id), eq(incomes.categoryId, "orders")),
      columns: { id: true },
    });
    assert.equal(paidOrderIncomes.length, 1);

    const paidPaymentTxRows = await db.query.paymentTransactions.findMany({
      where: and(
        eq(paymentTransactions.orderId, paidPublicOrder.id),
        eq(paymentTransactions.providerTransactionId, paidPaymentInit.providerTransactionId)
      ),
      columns: {
        id: true,
        status: true,
        completedAt: true,
      },
    });
    assert.equal(paidPaymentTxRows.length, 1);
    assert.equal(paidPaymentTxRows[0]?.status, "paid");
    assert.notEqual(paidPaymentTxRows[0]?.completedAt ?? null, null);

    const timedOutNoInitOrder = await request(baseUrl, "POST", `/api/public/${orgSlug}/orders`, {
      body: {
        customerName: `Timed Out No Init ${unique}`,
        customerPhone: "0900000077",
        customerAddress: "Ho Chi Minh City",
        items: [{ productId, quantity: 1 }],
      },
    });
    assert(timedOutNoInitOrder.id);

    const timedOutWithInitOrder = await request(
      baseUrl,
      "POST",
      `/api/public/${orgSlug}/orders`,
      {
        body: {
          customerName: `Timed Out With Init ${unique}`,
          customerPhone: "0900000066",
          customerAddress: "Ho Chi Minh City",
          items: [{ productId, quantity: 2 }],
        },
      }
    );
    assert(timedOutWithInitOrder.id);

    const qtyBeforeTimeoutCleanup = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyBeforeTimeoutCleanup.quantities[productId], 23);

    const timedOutPaymentInit = await request(
      baseUrl,
      "POST",
      `/api/public/${orgSlug}/orders/${timedOutWithInitOrder.id}/payment/init`
    );
    assert.equal(typeof timedOutPaymentInit.paymentToken, "string");
    assert.equal(typeof timedOutPaymentInit.providerTransactionId, "string");

    const staleDate = new Date(Date.now() - 16 * 60 * 1000);
    await db
      .update(orders)
      .set({
        createdAt: staleDate,
        updatedAt: staleDate,
      })
      .where(
        and(
          eq(orders.id, timedOutNoInitOrder.id),
          eq(orders.organizationId, ownerMembership.organizationId)
        )
      );
    await db
      .update(orders)
      .set({
        createdAt: staleDate,
        updatedAt: staleDate,
      })
      .where(
        and(
          eq(orders.id, timedOutWithInitOrder.id),
          eq(orders.organizationId, ownerMembership.organizationId)
        )
      );
    await db
      .update(paymentTransactions)
      .set({
        initiatedAt: staleDate,
        createdAt: staleDate,
        updatedAt: staleDate,
      })
      .where(
        and(
          eq(paymentTransactions.orderId, timedOutWithInitOrder.id),
          eq(paymentTransactions.providerTransactionId, timedOutPaymentInit.providerTransactionId)
        )
      );

    const timeoutCleanupResult = await expireStalePublicOrdersService({
      now: new Date(),
    });
    assert.equal(timeoutCleanupResult.expiredOrderCount >= 2, true);
    assert.equal(timeoutCleanupResult.failedPaymentTransactionCount >= 1, true);

    const timedOutNoInitStatus = await request(
      baseUrl,
      "GET",
      `/api/public/${orgSlug}/orders/${timedOutNoInitOrder.id}/status`
    );
    assert.equal(timedOutNoInitStatus.status, "cancelled");
    assert.equal(timedOutNoInitStatus.paymentStatus, "failed");
    assert.equal(timedOutNoInitStatus.shippingStatus, "cancelled");

    const timedOutWithInitStatus = await request(
      baseUrl,
      "GET",
      `/api/public/${orgSlug}/orders/${timedOutWithInitOrder.id}/status`
    );
    assert.equal(timedOutWithInitStatus.status, "cancelled");
    assert.equal(timedOutWithInitStatus.paymentStatus, "failed");
    assert.equal(timedOutWithInitStatus.shippingStatus, "cancelled");

    const qtyAfterTimeoutCleanup = await request(
      baseUrl,
      "GET",
      `/api/v1/stocks/quantities?productIds=${productId}`,
      { headers: ownerHeaders }
    );
    assert.equal(qtyAfterTimeoutCleanup.quantities[productId], 26);

    const timedOutPaymentTxRows = await db.query.paymentTransactions.findMany({
      where: and(
        eq(paymentTransactions.orderId, timedOutWithInitOrder.id),
        eq(paymentTransactions.providerTransactionId, timedOutPaymentInit.providerTransactionId)
      ),
      columns: {
        id: true,
        status: true,
        failedAt: true,
      },
    });
    assert.equal(timedOutPaymentTxRows.length, 1);
    assert.equal(timedOutPaymentTxRows[0]?.status, "failed");
    assert.notEqual(timedOutPaymentTxRows[0]?.failedAt ?? null, null);

    const timeoutCleanupReplay = await expireStalePublicOrdersService({
      now: new Date(),
    });
    assert.equal(timeoutCleanupReplay.expiredOrderCount, 0);
    assert.equal(timeoutCleanupReplay.failedPaymentTransactionCount, 0);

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
    await stopBackgroundWorkers();
    await closeExternalRateLimitStore();
    await closeCacheConnection();
    await closeDb();
  }
}

async function createAuthenticatedOwner(baseUrl: string): Promise<AuthenticatedMember> {
  const authUser = await signUpTestUser(baseUrl, "Integration Owner", `it-owner-${randomUUID()}`);
  const organizationId = `it-org-${randomUUID()}`;
  const memberId = `it-owner-row-${randomUUID()}`;
  const now = new Date();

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
    userId: authUser.userId,
    role: "owner",
    createdAt: now,
  });

  return {
    ...authUser,
    memberId,
    organizationId,
  };
}

async function createAuthenticatedMember(
  baseUrl: string,
  organizationId: string,
  label: string
): Promise<AuthenticatedMember> {
  const authUser = await signUpTestUser(
    baseUrl,
    `Integration Member ${label}`,
    `it-member-${label}-${randomUUID()}`
  );
  const memberId = `it-member-row-${label}-${randomUUID()}`;

  await db.insert(member).values({
    id: memberId,
    organizationId,
    userId: authUser.userId,
    role: "member",
    createdAt: new Date(),
  });

  return {
    ...authUser,
    organizationId,
    memberId,
  };
}

function buildInternalApiHeaders(memberContext: AuthenticatedMember) {
  return {
    Cookie: memberContext.cookieHeader,
    "x-organization-id": memberContext.organizationId,
  };
}

async function signUpTestUser(
  baseUrl: string,
  name: string,
  emailPrefix: string
): Promise<AuthenticatedUser> {
  const email = `${emailPrefix}@example.com`;
  const password = `Pass-${randomUUID()}-123`;
  const signUpResponse = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: env.APP_BASE_URL,
    },
    body: JSON.stringify({
      name,
      email,
      password,
    }),
  });

  const signUpBodyText = await signUpResponse.text();
  const signUpBody = signUpBodyText ? JSON.parse(signUpBodyText) : null;
  if (!signUpResponse.ok) {
    throw new Error(
      `Auth sign-up failed: ${signUpResponse.status} ${JSON.stringify(signUpBody)}`
    );
  }

  const cookieHeader = toCookieHeader(signUpResponse.headers);
  if (!cookieHeader) {
    throw new Error("Auth sign-up did not return a session cookie");
  }

  const sessionResponse = await fetch(`${baseUrl}/api/auth/get-session`, {
    method: "GET",
    headers: {
      Cookie: cookieHeader,
    },
  });

  const sessionBodyText = await sessionResponse.text();
  const sessionBody = sessionBodyText ? JSON.parse(sessionBodyText) : null;
  if (!sessionResponse.ok || !sessionBody?.user?.id) {
    throw new Error(
      `Auth session lookup failed: ${sessionResponse.status} ${JSON.stringify(sessionBody)}`
    );
  }

  return {
    cookieHeader,
    userId: sessionBody.user.id,
  };
}

async function ensureOrganizationSlug(
  organizationId: string,
  suffix: string
) {
  const existing = await db.query.organization.findFirst({
    where: eq(organization.id, organizationId),
    columns: { slug: true },
  });

  if (existing?.slug) {
    return existing.slug;
  }

  const slug = `it-org-${suffix}`;
  await db
    .update(organization)
    .set({ slug })
    .where(eq(organization.id, organizationId));

  return slug;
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

function toCookieHeader(headers: Headers) {
  const setCookieHeaders =
    (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.() ??
    [];

  if (setCookieHeaders.length === 0) {
    const singleHeader = headers.get("set-cookie");
    if (!singleHeader) {
      return "";
    }

    return singleHeader
      .split(/,(?=[^;]+=[^;]+)/)
      .map((cookie) => cookie.split(";")[0]?.trim())
      .filter((cookie): cookie is string => Boolean(cookie))
      .join("; ");
  }

  return setCookieHeaders
    .map((cookie) => cookie.split(";")[0]?.trim())
    .filter((cookie): cookie is string => Boolean(cookie))
    .join("; ");
}

async function wait(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(
  predicate: () => Promise<boolean>,
  timeoutMs = 5_000,
  intervalMs = 100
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
      eq(paymentEvents.status, "pending")
    ),
    columns: { id: true },
  });

  for (const event of pendingEvents) {
    await processPaymentEvent(event.id);
  }
}

main().catch((error) => {
  console.error("Integration tests failed");
  console.error(error);
  process.exit(1);
});




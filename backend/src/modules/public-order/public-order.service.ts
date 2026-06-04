import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNull, lte } from "drizzle-orm";
import { db } from "../../db";
import { categories, orderItems, orders, products } from "../../db/schema";
import { HttpError } from "../../lib/http-error";
import { safeRefreshOrderDailyMetrics } from "../../lib/order-daily-metrics";
import {
  createReservationsTx,
  getAvailableStock,
  releaseReservationsTx,
} from "../../lib/stock-reservation";
import { calculateOrderTotals } from "../../lib/tax";
import {
  getQuantityRuleError,
  resolveEffectiveSellingPrice,
  resolvePriceSource,
} from "../product/product-pricing";
import { createStockTransactionsTx } from "../stock/stock.shared";
import {
  buildPublicOrderStockTransactions,
  getLatestPublicOrderActivityMs,
  getOrganizationBySlug,
  listPendingPublicPaymentTransactionsTx,
  lockPublicOrderTx,
  PUBLIC_ORDER_TIMEOUT_CANCEL_REASON,
  PUBLIC_ORDER_TIMEOUT_MS,
  PublicOrderCleanupConflictError,
  restorePublicOrderStockIfNeededTx,
  VNPAY_PAYMENT_PROVIDER,
  failPendingPublicPaymentTransactionsTx,
} from "./public-order.shared";

type PublicOrderItemInput = {
  productId: string;
  quantity: number;
};

type CreatePublicOrderInput = {
  orgSlug: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  notes?: string;
  items: PublicOrderItemInput[];
};

function generatePublicOrderNumber() {
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `PO-${stamp}-${suffix}`;
}

export async function listPublicProductsService(orgSlug: string) {
  const org = await getOrganizationBySlug(orgSlug);

  const [categoryRows, productRows] = await Promise.all([
    db.query.categories.findMany({
      where: eq(categories.organizationId, org.id),
      columns: {
        id: true,
        name: true,
      },
    }),
    db.query.products.findMany({
      where: and(
        eq(products.organizationId, org.id),
        eq(products.isActive, true),
        isNull(products.deletedAt)
      ),
      columns: {
        id: true,
        categoryId: true,
        name: true,
        sku: true,
        imageUrl: true,
        listPrice: true,
        currentSellingPrice: true,
        promoPrice: true,
        promoStartAt: true,
        promoEndAt: true,
        salePrice: true,
        minOrderQty: true,
        maxOrderQty: true,
        orderQtyStep: true,
        unit: true,
      },
      orderBy: [desc(products.createdAt)],
    }),
  ]);

  // Subtract active reservations để khách thấy "available" thật, không phải
  // currentStock (đang bị treo bởi đơn đang chờ thanh toán của khách khác).
  const availableMap = await getAvailableStock(
    db,
    org.id,
    productRows.map((item) => item.id)
  );

  const categoryNameById = new Map(categoryRows.map((item) => [item.id, item.name]));
  const mappedProducts = productRows.map((item) => ({
    id: item.id,
    name: item.name,
    salePrice: resolveEffectiveSellingPrice(item),
    listPrice: item.listPrice,
    currentSellingPrice: item.currentSellingPrice,
    promoPrice: item.promoPrice,
    unit: item.unit,
    sku: item.sku,
    imageUrl: item.imageUrl,
    minOrderQty: item.minOrderQty,
    maxOrderQty: item.maxOrderQty,
    orderQtyStep: item.orderQtyStep,
    availableStock: availableMap.get(item.id) ?? 0,
    categoryId: item.categoryId,
    categoryName: item.categoryId ? (categoryNameById.get(item.categoryId) ?? null) : null,
  }));

  return {
    organization: {
      id: org.id,
      name: org.name,
      slug: org.slug,
      logo: org.logo,
      paymentProvider: VNPAY_PAYMENT_PROVIDER,
    },
    products: mappedProducts,
  };
}

export async function createPublicOrderService(input: CreatePublicOrderInput) {
  const { orgSlug, customerName, customerPhone, customerAddress, notes, items } = input;
  const org = await getOrganizationBySlug(orgSlug);

  if (items.length === 0) {
    throw new HttpError(400, "Order must contain at least one item");
  }

  const productIds = [...new Set(items.map((item) => item.productId))];
  const productRows = await db.query.products.findMany({
    where: and(
      eq(products.organizationId, org.id),
      inArray(products.id, productIds),
      eq(products.isActive, true),
      isNull(products.deletedAt)
    ),
    columns: {
      id: true,
      name: true,
      sku: true,
      unit: true,
      imageUrl: true,
      listPrice: true,
      currentSellingPrice: true,
      promoPrice: true,
      promoStartAt: true,
      promoEndAt: true,
      salePrice: true,
      minOrderQty: true,
      maxOrderQty: true,
      orderQtyStep: true,
    },
  });

  if (productRows.length !== productIds.length) {
    throw new HttpError(400, "One or more products are invalid");
  }

  const productById = new Map(productRows.map((item) => [item.id, item]));
  const computedItems = items.map((item, index) => {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new HttpError(400, `items[${index}].quantity must be an integer > 0`);
    }

    const product = productById.get(item.productId);
    if (!product) {
      throw new HttpError(400, `items[${index}].productId is invalid`);
    }

    const quantityRuleError = getQuantityRuleError(product, item.quantity);
    if (quantityRuleError) {
      throw new HttpError(400, `${product.name}: ${quantityRuleError}`);
    }

    const effectiveSellingPrice = resolveEffectiveSellingPrice(product);
    const subtotal = effectiveSellingPrice * item.quantity;
    return {
      productId: item.productId,
      productName: product.name,
      productSku: product.sku,
      productUnit: product.unit,
      productImageUrl: product.imageUrl,
      quantity: item.quantity,
      unitPrice: effectiveSellingPrice,
      listPrice: product.listPrice,
      sellingPrice: effectiveSellingPrice,
      discountAmount: Math.max(
        (product.listPrice ?? effectiveSellingPrice) - effectiveSellingPrice,
        0
      ),
      taxAmount: 0,
      priceSource: resolvePriceSource(product),
      subtotal,
    };
  });

  const subtotal = computedItems.reduce((sum, item) => sum + item.subtotal, 0);
  const { taxTotal, total } = calculateOrderTotals({ subtotal });
  const orderId = randomUUID();
  const orderNumber = generatePublicOrderNumber();
  const now = new Date();
  const deliveryInfo = {
    customerName,
    customerPhone,
    customerAddress,
  };

  await db.transaction(async (tx) => {
    await tx.insert(orders).values({
      id: orderId,
      organizationId: org.id,
      customerId: null,
      orderNumber,
      status: "pending",
      paymentStatus: "pending",
      shippingStatus: "pending",
      paymentMethod: "public",
      source: "public_store",
      salesChannel: "public_web",
      subtotal,
      discountAmount: 0,
      itemDiscountTotal: computedItems.reduce((sum, item) => sum + item.discountAmount, 0),
      taxTotal,
      shippingFee: 0,
      total,
      notes: notes || null,
      isPublicOrder: true,
      deliveryInfo,
      createdBy: null,
      assignedTo: null,
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(orderItems).values(
      computedItems.map((item) => ({
        id: randomUUID(),
        orderId,
        productId: item.productId,
        productName: item.productName,
        productSku: item.productSku,
        productUnit: item.productUnit,
        productImageUrl: item.productImageUrl,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        listPrice: item.listPrice,
        sellingPrice: item.sellingPrice,
        discountAmount: item.discountAmount,
        taxAmount: item.taxAmount,
        priceSource: item.priceSource,
        subtotal: item.subtotal,
        createdAt: now,
      }))
    );

    // Reservation thay vì stock-out: order chỉ "giữ chỗ" cho đến khi VNPay
    // confirm. Khách walk-in vẫn thấy stock thật (POS query subtract reservation).
    const expiresAt = new Date(now.getTime() + PUBLIC_ORDER_TIMEOUT_MS);
    await createReservationsTx(tx, {
      organizationId: org.id,
      orderId,
      items: computedItems.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
      expiresAt,
    });
  });

  await safeRefreshOrderDailyMetrics({ organizationId: org.id, date: now });

  return {
    id: orderId,
    orderNumber,
    total,
    status: "pending",
    paymentStatus: "pending",
    shippingStatus: "pending",
    createdAt: now.toISOString(),
  };
}

export async function getPublicOrderStatusService(orgSlug: string, orderId: string) {
  const org = await getOrganizationBySlug(orgSlug);

  const order = await db.query.orders.findFirst({
    where: and(
      eq(orders.id, orderId),
      eq(orders.organizationId, org.id),
      eq(orders.isPublicOrder, true)
    ),
    columns: {
      id: true,
      orderNumber: true,
      total: true,
      status: true,
      paymentStatus: true,
      shippingStatus: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!order) {
    throw new HttpError(404, "Public order not found");
  }

  return order;
}

export async function expireStalePublicOrdersService(input?: { now?: Date }) {
  const now = input?.now ?? new Date();
  const cutoff = new Date(now.getTime() - PUBLIC_ORDER_TIMEOUT_MS);

  const candidateOrders = await db.query.orders.findMany({
    where: and(
      eq(orders.isPublicOrder, true),
      eq(orders.status, "pending"),
      eq(orders.paymentStatus, "pending"),
      eq(orders.shippingStatus, "pending"),
      lte(orders.createdAt, cutoff)
    ),
    columns: {
      id: true,
      organizationId: true,
    },
  });

  let expiredOrderCount = 0;
  let failedPaymentTransactionCount = 0;

  for (const candidateOrder of candidateOrders) {
    try {
      const expired = await db.transaction(async (tx) => {
        const lockedOrder = await lockPublicOrderTx(tx, {
          organizationId: candidateOrder.organizationId,
          orderId: candidateOrder.id,
          requirePendingLifecycle: true,
        });

        if (!lockedOrder) {
          return null;
        }

        const pendingPaymentRows = await listPendingPublicPaymentTransactionsTx(
          tx,
          lockedOrder.organizationId,
          lockedOrder.id
        );

        if (
          getLatestPublicOrderActivityMs(lockedOrder.createdAt, pendingPaymentRows) >
          cutoff.getTime()
        ) {
          return null;
        }

        const failedPendingPaymentRows =
          pendingPaymentRows.length > 0
            ? await failPendingPublicPaymentTransactionsTx(tx, {
                organizationId: lockedOrder.organizationId,
                orderId: lockedOrder.id,
                now,
                reason: "timeout_cleanup",
                expectedPendingCount: pendingPaymentRows.length,
              })
            : [];

        const [updatedOrder] = await tx
          .update(orders)
          .set({
            status: "cancelled",
            paymentStatus: "failed",
            shippingStatus: "cancelled",
            cancelReason: PUBLIC_ORDER_TIMEOUT_CANCEL_REASON,
            updatedAt: now,
          })
          .where(
            and(
              eq(orders.id, lockedOrder.id),
              eq(orders.organizationId, lockedOrder.organizationId),
              eq(orders.isPublicOrder, true),
              eq(orders.status, "pending"),
              eq(orders.paymentStatus, "pending"),
              eq(orders.shippingStatus, "pending")
            )
          )
          .returning({
            id: orders.id,
          });

        if (!updatedOrder) {
          throw new PublicOrderCleanupConflictError(
            "Public order changed while timeout cleanup was running"
          );
        }

        // Release reservations: chưa từng stock-out → chỉ mark released_at.
        await releaseReservationsTx(tx, {
          organizationId: lockedOrder.organizationId,
          orderId: lockedOrder.id,
        });

        // Compat với đơn cũ tạo trước migration reservation (vẫn có stock-out):
        // restore stock nếu cần. No-op nếu đơn mới (chỉ có reservation, không stock-tx).
        await restorePublicOrderStockIfNeededTx(tx, {
          organizationId: lockedOrder.organizationId,
          orderId: lockedOrder.id,
          orderNumber: lockedOrder.orderNumber,
          now,
          notes: `Public order ${lockedOrder.orderNumber} expired before payment completion`,
        });

        return {
          failedPaymentTransactionCount: failedPendingPaymentRows.length,
        };
      });

      if (!expired) {
        continue;
      }

      expiredOrderCount += 1;
      failedPaymentTransactionCount += expired.failedPaymentTransactionCount;
    } catch (error) {
      if (error instanceof PublicOrderCleanupConflictError) {
        continue;
      }

      throw error;
    }
  }

  return {
    expiredOrderCount,
    failedPaymentTransactionCount,
    cutoff: cutoff.toISOString(),
  };
}

import { createHmac, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  categories,
  incomes,
  orderItems,
  orders,
  organization,
  paymentTransactions,
  products,
} from "../../db/schema";
import { env } from "../../config/env";
import { HttpError } from "../../lib/http-error";
import {
  getQuantityRuleError,
  resolveEffectiveSellingPrice,
  resolvePriceSource,
} from "../product/product-pricing";
import {
  createStockTransactionsTx,
  getReferenceStockMovementState,
} from "../stock/stock.shared";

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

type PaymentCallbackStatus = "paid" | "failed";

type PaymentTokenPayload = {
  organizationId: string;
  orderId: string;
  provider: string;
  providerTransactionId: string;
  exp: number;
};

type PublicOrderTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const PUBLIC_ORDER_TIMEOUT_MS = env.PUBLIC_ORDER_TIMEOUT_MINUTES * 60 * 1000;
const PAYMENT_TOKEN_TTL_MS = PUBLIC_ORDER_TIMEOUT_MS;
const MOCK_PAYMENT_PROVIDER = "mock";
const PUBLIC_ORDER_TIMEOUT_CANCEL_REASON = "payment_timeout";

type IncomeDbLike = Pick<typeof db, "query" | "insert">;

class PublicOrderCleanupConflictError extends Error {}

function generatePublicOrderNumber() {
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `PO-${stamp}-${suffix}`;
}

function getPaymentSecret() {
  return env.PUBLIC_PAYMENT_SECRET;
}

function toBase64Url(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function fromBase64Url(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function signPayload(payload: string) {
  return createHmac("sha256", getPaymentSecret()).update(payload).digest("base64url");
}

function buildPaymentToken(payload: PaymentTokenPayload) {
  const payloadBase64 = toBase64Url(JSON.stringify(payload));
  const signature = signPayload(payloadBase64);
  return `${payloadBase64}.${signature}`;
}

function verifyPaymentToken(token: string): PaymentTokenPayload {
  const [payloadBase64, signature] = token.split(".");
  if (!payloadBase64 || !signature) {
    throw new HttpError(400, "Invalid payment token");
  }

  const expectedSignature = signPayload(payloadBase64);
  if (signature !== expectedSignature) {
    throw new HttpError(401, "Payment token signature is invalid");
  }

  let payload: PaymentTokenPayload;
  try {
    payload = JSON.parse(fromBase64Url(payloadBase64)) as PaymentTokenPayload;
  } catch {
    throw new HttpError(400, "Invalid payment token payload");
  }
  if (
    !payload.organizationId ||
    !payload.orderId ||
    !payload.provider ||
    !payload.providerTransactionId ||
    typeof payload.exp !== "number"
  ) {
    throw new HttpError(400, "Invalid payment token payload");
  }

  if (payload.exp < Date.now()) {
    throw new HttpError(401, "Payment token has expired");
  }

  return payload;
}

async function getOrganizationBySlug(orgSlug: string) {
  const org = await db.query.organization.findFirst({
    where: eq(organization.slug, orgSlug),
    columns: {
      id: true,
      name: true,
      slug: true,
      logo: true,
    },
  });

  if (!org) {
    throw new HttpError(404, "Store not found");
  }

  return org;
}

async function createIncomeIfMissingForOrder(
  client: IncomeDbLike,
  organizationId: string,
  orderId: string
) {
  const existing = await client.query.incomes.findFirst({
    where: and(eq(incomes.referenceId, orderId), eq(incomes.categoryId, "orders")),
    columns: { id: true },
  });

  if (existing) {
    return;
  }

  const order = await client.query.orders.findFirst({
    where: and(eq(orders.id, orderId), eq(orders.organizationId, organizationId)),
    columns: {
      id: true,
      orderNumber: true,
      total: true,
      notes: true,
      createdAt: true,
    },
  });

  if (!order) {
    return;
  }

  const orderDate = new Date(order.createdAt);
  await client.insert(incomes).values({
    id: randomUUID(),
    organizationId,
    name: order.orderNumber,
    categoryId: "orders",
    referenceId: order.id,
    amount: order.total,
    expectedDate: orderDate,
    receivedDate: orderDate,
    notes: order.notes,
    createdBy: null,
    createdAt: orderDate,
    updatedAt: orderDate,
  });
}

async function lockPublicOrderTx(
  tx: PublicOrderTx,
  input: {
    organizationId: string;
    orderId: string;
    requirePendingLifecycle?: boolean;
  }
) {
  const filters = [
    eq(orders.id, input.orderId),
    eq(orders.organizationId, input.organizationId),
    eq(orders.isPublicOrder, true),
  ];

  if (input.requirePendingLifecycle) {
    filters.push(
      eq(orders.status, "pending"),
      eq(orders.paymentStatus, "pending"),
      eq(orders.shippingStatus, "pending")
    );
  }

  const [lockedOrder] = await tx
    .update(orders)
    .set({
      updatedAt: sql`${orders.updatedAt}`,
    })
    .where(and(...filters))
    .returning({
      id: orders.id,
      organizationId: orders.organizationId,
      orderNumber: orders.orderNumber,
      total: orders.total,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      shippingStatus: orders.shippingStatus,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
    });

  return lockedOrder ?? null;
}

async function listPendingMockPaymentTransactionsTx(
  tx: PublicOrderTx,
  organizationId: string,
  orderId: string
) {
  return tx.query.paymentTransactions.findMany({
    where: and(
      eq(paymentTransactions.organizationId, organizationId),
      eq(paymentTransactions.orderId, orderId),
      eq(paymentTransactions.provider, MOCK_PAYMENT_PROVIDER),
      eq(paymentTransactions.status, "pending")
    ),
    columns: {
      id: true,
      paymentToken: true,
      providerTransactionId: true,
      initiatedAt: true,
    },
    orderBy: [desc(paymentTransactions.initiatedAt)],
  });
}

function getLatestPublicOrderActivityMs(
  orderCreatedAt: Date | string,
  pendingPaymentRows: Array<{ initiatedAt: Date | string }>
) {
  const orderCreatedAtMs = new Date(orderCreatedAt).getTime();
  const latestPaymentActivityMs = pendingPaymentRows.reduce((latest, row) => {
    return Math.max(latest, new Date(row.initiatedAt).getTime());
  }, 0);

  return Math.max(orderCreatedAtMs, latestPaymentActivityMs);
}

async function failPendingMockPaymentTransactionsTx(
  tx: PublicOrderTx,
  input: {
    organizationId: string;
    orderId: string;
    now: Date;
    reason: "timeout_cleanup" | "replaced_by_new_init";
    expectedPendingCount?: number;
  }
) {
  const callbackPayload = JSON.stringify({
    source: input.reason,
    provider: MOCK_PAYMENT_PROVIDER,
    status: "failed",
    handledAt: input.now.toISOString(),
  });

  const failedRows = await tx
    .update(paymentTransactions)
    .set({
      status: "failed",
      callbackPayload,
      failedAt: input.now,
      updatedAt: input.now,
    })
    .where(
      and(
        eq(paymentTransactions.organizationId, input.organizationId),
        eq(paymentTransactions.orderId, input.orderId),
        eq(paymentTransactions.provider, MOCK_PAYMENT_PROVIDER),
        eq(paymentTransactions.status, "pending")
      )
    )
    .returning({
      id: paymentTransactions.id,
    });

  if (
    input.expectedPendingCount !== undefined &&
    failedRows.length !== input.expectedPendingCount
  ) {
    throw new PublicOrderCleanupConflictError(
      "Pending payment transactions changed while finalizing public order"
    );
  }

  return failedRows;
}

async function restorePublicOrderStockIfNeededTx(
  tx: PublicOrderTx,
  input: {
    organizationId: string;
    orderId: string;
    orderNumber: string;
    now: Date;
    notes: string;
  }
) {
  const stockState = await getReferenceStockMovementState(
    input.organizationId,
    "order",
    input.orderId,
    tx
  );

  if (!stockState.hasOutbound || stockState.hasInbound) {
    return false;
  }

  const existingItems = await tx.query.orderItems.findMany({
    where: eq(orderItems.orderId, input.orderId),
    columns: {
      productId: true,
      quantity: true,
    },
  });

  await createStockTransactionsTx(
    tx,
    buildPublicOrderStockTransactions(existingItems, {
      organizationId: input.organizationId,
      orderId: input.orderId,
      orderNumber: input.orderNumber,
      type: "in",
      notes: input.notes,
      createdAt: input.now,
    })
  );

  return true;
}

function buildPublicOrderStockTransactions(
  items: Array<{ productId: string; quantity: number }>,
  input: {
    organizationId: string;
    orderId: string;
    orderNumber: string;
    type: "in" | "out";
    notes: string;
    createdAt: Date;
  }
) {
  return items.map((item) => ({
    organizationId: input.organizationId,
    productId: item.productId,
    type: input.type,
    quantity: item.quantity,
    referenceType: "order",
    referenceId: input.orderId,
    notes: input.notes,
    createdAt: input.createdAt,
  }));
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
    categoryId: item.categoryId,
    categoryName: item.categoryId ? (categoryNameById.get(item.categoryId) ?? null) : null,
  }));

  return {
    organization: org,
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
      discountAmount: Math.max((product.listPrice ?? effectiveSellingPrice) - effectiveSellingPrice, 0),
      taxAmount: 0,
      priceSource: resolvePriceSource(product),
      subtotal,
    };
  });

  const subtotal = computedItems.reduce((sum, item) => sum + item.subtotal, 0);
  const orderId = randomUUID();
  const orderNumber = generatePublicOrderNumber();
  const now = new Date();
  const deliveryInfo = JSON.stringify({
    customerName,
    customerPhone,
    customerAddress,
  });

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
      taxTotal: 0,
      shippingFee: 0,
      total: subtotal,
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

    await createStockTransactionsTx(
      tx,
      buildPublicOrderStockTransactions(computedItems, {
        organizationId: org.id,
        orderId,
        orderNumber,
        type: "out",
        notes: `Create public order ${orderNumber}`,
        createdAt: now,
      })
    );
  });

  return {
    id: orderId,
    orderNumber,
    total: subtotal,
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

export async function initPublicPaymentService(orgSlug: string, orderId: string) {
  const org = await getOrganizationBySlug(orgSlug);
  return db.transaction(async (tx) => {
    const lockedOrder = await lockPublicOrderTx(tx, {
      organizationId: org.id,
      orderId,
      requirePendingLifecycle: true,
    });

    if (!lockedOrder) {
      const existingOrder = await tx.query.orders.findFirst({
        where: and(
          eq(orders.id, orderId),
          eq(orders.organizationId, org.id),
          eq(orders.isPublicOrder, true)
        ),
        columns: {
          id: true,
          status: true,
          paymentStatus: true,
          shippingStatus: true,
        },
      });

      if (!existingOrder) {
        throw new HttpError(404, "Public order not found");
      }

      if (existingOrder.paymentStatus !== "pending") {
        throw new HttpError(409, "Payment can only be initialized for pending public orders");
      }

      throw new HttpError(409, "Cancelled public orders cannot accept payment");
    }

    const now = new Date();
    const pendingPaymentRows = await listPendingMockPaymentTransactionsTx(
      tx,
      lockedOrder.organizationId,
      lockedOrder.id
    );
    const activePendingTx = pendingPaymentRows.find((row) => {
      return now.getTime() - new Date(row.initiatedAt).getTime() < PAYMENT_TOKEN_TTL_MS;
    });

    if (activePendingTx?.paymentToken) {
      return {
        orderId: lockedOrder.id,
        orderNumber: lockedOrder.orderNumber,
        total: lockedOrder.total,
        paymentStatus: lockedOrder.paymentStatus,
        paymentToken: activePendingTx.paymentToken,
        providerTransactionId: activePendingTx.providerTransactionId,
        expiresInSeconds: Math.floor(PAYMENT_TOKEN_TTL_MS / 1000),
      };
    }

    if (pendingPaymentRows.length > 0) {
      await failPendingMockPaymentTransactionsTx(tx, {
        organizationId: lockedOrder.organizationId,
        orderId: lockedOrder.id,
        now,
        reason: "replaced_by_new_init",
        expectedPendingCount: pendingPaymentRows.length,
      });
    }

    const providerTransactionId = `${MOCK_PAYMENT_PROVIDER}_${randomUUID()}`;
    const paymentToken = buildPaymentToken({
      organizationId: lockedOrder.organizationId,
      orderId: lockedOrder.id,
      provider: MOCK_PAYMENT_PROVIDER,
      providerTransactionId,
      exp: now.getTime() + PAYMENT_TOKEN_TTL_MS,
    });

    await tx.insert(paymentTransactions).values({
      id: randomUUID(),
      organizationId: lockedOrder.organizationId,
      orderId: lockedOrder.id,
      provider: MOCK_PAYMENT_PROVIDER,
      providerTransactionId,
      paymentToken,
      amount: lockedOrder.total,
      currency: "VND",
      status: "pending",
      requestPayload: JSON.stringify({
        orderId: lockedOrder.id,
        orderNumber: lockedOrder.orderNumber,
        provider: MOCK_PAYMENT_PROVIDER,
        providerTransactionId,
        expiresInSeconds: Math.floor(PAYMENT_TOKEN_TTL_MS / 1000),
      }),
      callbackPayload: null,
      initiatedAt: now,
      completedAt: null,
      failedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    return {
      orderId: lockedOrder.id,
      orderNumber: lockedOrder.orderNumber,
      total: lockedOrder.total,
      paymentStatus: lockedOrder.paymentStatus,
      paymentToken,
      providerTransactionId,
      expiresInSeconds: Math.floor(PAYMENT_TOKEN_TTL_MS / 1000),
    };
  });
}

export async function confirmPublicPaymentByTokenService(
  paymentToken: string,
  status: PaymentCallbackStatus,
  providerTransactionId: string
) {
  const payload = verifyPaymentToken(paymentToken);
  if (payload.provider !== MOCK_PAYMENT_PROVIDER) {
    throw new HttpError(400, "Unsupported payment provider");
  }

  if (providerTransactionId !== payload.providerTransactionId) {
    throw new HttpError(400, "Payment transaction mismatch");
  }

  const targetPaymentStatus = status === "paid" ? "paid" : "failed";
  const now = new Date();

  const updated = await db.transaction(async (tx) => {
    const lockedOrder = await lockPublicOrderTx(tx, {
      organizationId: payload.organizationId,
      orderId: payload.orderId,
    });

    if (!lockedOrder) {
      throw new HttpError(404, "Public order not found for payment callback");
    }

    const getCurrentOrderStatus = async () => {
      const order = await tx.query.orders.findFirst({
        where: and(
          eq(orders.id, payload.orderId),
          eq(orders.organizationId, payload.organizationId),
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
        throw new HttpError(404, "Public order not found for payment callback");
      }

      return order;
    };

    const existingPaymentTx = await tx.query.paymentTransactions.findFirst({
      where: and(
        eq(paymentTransactions.orderId, payload.orderId),
        eq(paymentTransactions.organizationId, payload.organizationId),
        eq(paymentTransactions.provider, payload.provider),
        eq(paymentTransactions.providerTransactionId, payload.providerTransactionId)
      ),
      columns: {
        id: true,
        status: true,
      },
    });

    if (!existingPaymentTx) {
      throw new HttpError(404, "Payment transaction not found");
    }

    if (existingPaymentTx.status !== "pending") {
      if (existingPaymentTx.status === targetPaymentStatus) {
        return getCurrentOrderStatus();
      }

      throw new HttpError(409, "Payment transaction has already been finalized");
    }

    const [updatedPaymentTx] = await tx
      .update(paymentTransactions)
      .set({
        status: targetPaymentStatus,
        callbackPayload: JSON.stringify({
          paymentToken,
          provider: payload.provider,
          providerTransactionId,
          status,
        }),
        completedAt: status === "paid" ? now : null,
        failedAt: status === "failed" ? now : null,
        updatedAt: now,
      })
      .where(
        and(
          eq(paymentTransactions.id, existingPaymentTx.id),
          eq(paymentTransactions.status, "pending")
        )
      )
      .returning({
        id: paymentTransactions.id,
      });

    if (!updatedPaymentTx) {
      const latestPaymentTx = await tx.query.paymentTransactions.findFirst({
        where: eq(paymentTransactions.id, existingPaymentTx.id),
        columns: {
          status: true,
        },
      });

      if (!latestPaymentTx) {
        throw new HttpError(404, "Payment transaction not found");
      }

      if (latestPaymentTx.status === targetPaymentStatus) {
        return getCurrentOrderStatus();
      }

      throw new HttpError(409, "Payment transaction has already been finalized");
    }

    const nextStatus =
      status === "paid"
        ? (["draft", "pending"].includes(lockedOrder.status) ? "confirmed" : lockedOrder.status)
        : (lockedOrder.paymentStatus === "paid" ? lockedOrder.status : "cancelled");
    const nextShippingStatus =
      status === "failed" &&
      lockedOrder.paymentStatus !== "paid" &&
      lockedOrder.shippingStatus === "pending"
        ? "cancelled"
        : lockedOrder.shippingStatus;

    const [updatedOrder] = await tx
      .update(orders)
      .set({
        status: nextStatus,
        paymentStatus:
          lockedOrder.paymentStatus === "paid" && status === "failed"
            ? lockedOrder.paymentStatus
            : targetPaymentStatus,
        shippingStatus: nextShippingStatus,
        updatedAt: now,
      })
      .where(
        and(
          eq(orders.id, payload.orderId),
          eq(orders.organizationId, payload.organizationId),
          eq(orders.isPublicOrder, true)
        )
      )
      .returning({
        id: orders.id,
        orderNumber: orders.orderNumber,
        total: orders.total,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        shippingStatus: orders.shippingStatus,
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
      });

    if (
      status === "failed" &&
      lockedOrder.paymentStatus !== "paid"
    ) {
      await restorePublicOrderStockIfNeededTx(tx, {
        organizationId: payload.organizationId,
        orderId: payload.orderId,
        orderNumber: lockedOrder.orderNumber,
        now,
        notes: `Payment failed for public order ${lockedOrder.orderNumber}`,
      });
    }

    if (targetPaymentStatus === "paid") {
      await createIncomeIfMissingForOrder(tx, payload.organizationId, payload.orderId);
    }

    return updatedOrder;
  });

  if (!updated) {
    throw new HttpError(404, "Public order not found for payment callback");
  }

  return updated;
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

        const pendingPaymentRows = await listPendingMockPaymentTransactionsTx(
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
            ? await failPendingMockPaymentTransactionsTx(tx, {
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

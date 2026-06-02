import { randomUUID } from "node:crypto";
import { and, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { env } from "../../config/env";
import { db } from "../../db";
import {
  auditLogs,
  customers,
  incomes,
  member,
  organization,
  orderItems,
  orders,
  paymentTransactions,
  promotions,
  products,
  user,
} from "../../db/schema";
import { assertOwnScope, resolveAccess } from "../../lib/access-control";
import { createAuditLogTx } from "../../lib/audit-log";
import { HttpError } from "../../lib/http-error";
import { buildPaymentToken, verifyPaymentToken } from "../../lib/payment-token";
import {
  buildVnpayPaymentUrl,
  isVnpayPaymentSuccess,
  sanitizeVnpayOrderInfo,
} from "../../lib/vnpay";
import {
  getQuantityRuleError,
  resolveEffectiveSellingPrice,
  resolvePriceSource,
} from "../product/product-pricing";
import { syncCustomerLoyaltyTx } from "../customer/customer-loyalty";
import { resolvePromotionForOrder } from "../promotion/promotion.service";
import {
  createStockTransactionsTx,
  getReferenceStockMovementState,
} from "../stock/stock.shared";

type OrderStatus = "draft" | "pending" | "confirmed" | "completed" | "cancelled";
type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
type ShippingStatus = "pending" | "shipping" | "completed" | "cancelled" | "returned";
type PaymentCallbackStatus = "paid" | "failed";

type CreateOrderItemInput = {
  productId: string;
  quantity: number;
  unitPrice?: number;
};

type CreateOrderInput = {
  organizationId: string;
  userId?: string;
  customerId?: string;
  assignedMemberId?: string;
  source?: string;
  salesChannel?: string;
  paymentMethod?: string;
  paymentStatus?: PaymentStatus;
  shippingStatus?: ShippingStatus;
  promotionCode?: string;
  discountAmount?: number;
  shippingFee?: number;
  notes?: string;
  recipientName?: string;
  recipientPhone?: string;
  recipientAddress?: string;
  expectedDeliveryAt?: string;
  items: CreateOrderItemInput[];
};

type UpdateOrderStatusInput = {
  organizationId: string;
  userId?: string;
  orderId: string;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  shippingStatus?: ShippingStatus;
  notes?: string;
};

type InitOrderGatewayPaymentInput = {
  organizationId: string;
  userId?: string;
  orderId: string;
  clientIp?: string;
};

type GatewayPaymentInitResponse = {
  orderId: string;
  orderNumber: string;
  total: number;
  paymentStatus: string;
  provider: "vnpay";
  paymentAction: "redirect_url";
  paymentToken: string;
  providerTransactionId: string;
  expiresInSeconds: number;
  paymentUrl: string;
};

type PaymentRedirectContext = {
  orderId: string;
  orderNumber: string;
  paymentStatus: PaymentStatus;
};

const INTERNAL_PAYMENT_PROVIDER = "vnpay" as const;
const INTERNAL_ORDER_PAYMENT_TIMEOUT_MINUTES = env.PUBLIC_ORDER_TIMEOUT_MINUTES;
const INTERNAL_ORDER_PAYMENT_TTL_MS = INTERNAL_ORDER_PAYMENT_TIMEOUT_MINUTES * 60 * 1000;

type ListOrdersInput = {
  organizationId: string;
  userId?: string;
  page?: number;
  limit?: number;
  search?: string;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  shippingStatus?: ShippingStatus;
  customerId?: string;
  assignee?: "all" | "me" | "unassigned";
  assignedMemberId?: string;
};

const orderStatusTransitions: Record<OrderStatus, OrderStatus[]> = {
  draft: ["pending", "cancelled"],
  pending: ["confirmed", "cancelled", "completed"],
  confirmed: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

const shippingStatusTransitions: Record<ShippingStatus, ShippingStatus[]> = {
  pending: ["shipping", "cancelled"],
  shipping: ["completed", "cancelled", "returned"],
  completed: [],
  cancelled: [],
  returned: [],
};

function canTransition<T extends string>(
  from: T,
  to: T,
  transitions: Record<T, T[]>
) {
  if (from === to) {
    return true;
  }
  return transitions[from]?.includes(to) ?? false;
}

function shouldCountPromotionUsage(input: {
  promotionCode?: string | null;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
}) {
  return Boolean(
    input.promotionCode &&
      input.status !== "cancelled" &&
      input.paymentStatus !== "refunded"
  );
}

function generateOrderNumber() {
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `OD-${stamp}-${suffix}`;
}

function getPaymentSecret() {
  return env.PUBLIC_PAYMENT_SECRET;
}

function getVnpayConfig() {
  if (!env.VNPAY_TMN_CODE || !env.VNPAY_HASH_SECRET) {
    throw new HttpError(
      400,
      "VNPAY chua duoc cau hinh. Vui long thiet lap VNPAY_TMN_CODE va VNPAY_HASH_SECRET."
    );
  }

  return {
    tmnCode: env.VNPAY_TMN_CODE,
    hashSecret: env.VNPAY_HASH_SECRET,
    paymentUrl: env.VNPAY_PAYMENT_URL,
    returnUrl:
      env.VNPAY_RETURN_URL ??
      `${env.APP_BASE_URL.replace(/\/$/, "")}/api/public/payments/vnpay-return`,
    orderType: env.VNPAY_ORDER_TYPE,
    locale: env.VNPAY_LOCALE,
  };
}

function resolveClientIp(rawIp?: string) {
  const fallback = "127.0.0.1";
  if (!rawIp) {
    return fallback;
  }

  const normalized = rawIp.split(",")[0]?.trim().replace(/^::ffff:/, "");
  return normalized || fallback;
}

function generateProviderTransactionId() {
  const compactId = `${Date.now()}${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;
  return `VNP${compactId}`.slice(0, 64);
}

function buildVnpayRedirectTarget(input: {
  providerTransactionId: string;
  orderNumber: string;
  total: number;
  clientIp?: string;
}) {
  const config = getVnpayConfig();
  return buildVnpayPaymentUrl({
    tmnCode: config.tmnCode,
    hashSecret: config.hashSecret,
    paymentUrl: config.paymentUrl,
    returnUrl: config.returnUrl,
    txnRef: input.providerTransactionId,
    amount: input.total,
    ipAddr: resolveClientIp(input.clientIp),
    locale: config.locale,
    orderInfo: sanitizeVnpayOrderInfo(`Thanh toan ${input.orderNumber}`),
    orderType: config.orderType,
    expireMinutes: INTERNAL_ORDER_PAYMENT_TIMEOUT_MINUTES,
  }).paymentUrl;
}

export function buildInternalOrderFrontendUrl(input: {
  orderId: string;
  paymentStatus: string;
  responseCode?: string;
  transactionStatus?: string;
  message?: string;
}) {
  const url = new URL(`${env.FRONTEND_BASE_URL.replace(/\/$/, "")}/orders/${input.orderId}`);
  url.searchParams.set("paymentStatus", input.paymentStatus);
  url.searchParams.set("paymentProvider", INTERNAL_PAYMENT_PROVIDER);
  if (input.responseCode) {
    url.searchParams.set("responseCode", input.responseCode);
  }
  if (input.transactionStatus) {
    url.searchParams.set("transactionStatus", input.transactionStatus);
  }
  if (input.message) {
    url.searchParams.set("paymentMessage", input.message);
  }
  return url.toString();
}

function buildGatewayPaymentInitResponse(input: {
  orderId: string;
  orderNumber: string;
  total: number;
  paymentStatus: string;
  paymentToken: string;
  providerTransactionId: string;
  paymentUrl: string;
}): GatewayPaymentInitResponse {
  if (!input.paymentUrl) {
    throw new HttpError(500, "Khong tao duoc URL thanh toan VNPAY.");
  }

  return {
    orderId: input.orderId,
    orderNumber: input.orderNumber,
    total: input.total,
    paymentStatus: input.paymentStatus,
    provider: INTERNAL_PAYMENT_PROVIDER,
    paymentAction: "redirect_url",
    paymentToken: input.paymentToken,
    providerTransactionId: input.providerTransactionId,
    expiresInSeconds: Math.floor(INTERNAL_ORDER_PAYMENT_TTL_MS / 1000),
    paymentUrl: input.paymentUrl,
  };
}

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function lockInternalOrderTx(
  tx: DbTransaction,
  input: {
    organizationId: string;
    orderId: string;
  }
) {
  const [lockedOrder] = await tx
    .update(orders)
    .set({
      updatedAt: sql`${orders.updatedAt}`,
    })
    .where(
      and(
        eq(orders.id, input.orderId),
        eq(orders.organizationId, input.organizationId),
        eq(orders.isPublicOrder, false)
      )
    )
    .returning({
      id: orders.id,
      organizationId: orders.organizationId,
      customerId: orders.customerId,
      orderNumber: orders.orderNumber,
      total: orders.total,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      paymentMethod: orders.paymentMethod,
      shippingStatus: orders.shippingStatus,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
    });

  return lockedOrder ?? null;
}

async function failPendingInternalPaymentTransactionsTx(
  tx: DbTransaction,
  input: {
    organizationId: string;
    orderId: string;
    now: Date;
    reason: "replaced_by_new_init";
  }
) {
  const callbackPayload = JSON.stringify({
    source: input.reason,
    provider: "system_cleanup",
    status: "failed",
    handledAt: input.now.toISOString(),
  });

  return tx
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
        eq(paymentTransactions.status, "pending")
      )
    )
    .returning({
      id: paymentTransactions.id,
    });
}

async function createIncomeIfMissingTx(
  tx: DbTransaction,
  orderId: string,
  organizationId: string,
  userId?: string
) {
  const existing = await tx.query.incomes.findFirst({
    where: and(eq(incomes.referenceId, orderId), eq(incomes.categoryId, "orders")),
    columns: { id: true },
  });

  if (existing) {
    return;
  }

  const order = await tx.query.orders.findFirst({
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
  await tx.insert(incomes).values({
    id: randomUUID(),
    organizationId,
    name: order.orderNumber,
    categoryId: "orders",
    referenceId: order.id,
    amount: order.total,
    expectedDate: orderDate,
    receivedDate: orderDate,
    notes: order.notes,
    createdBy: userId,
    createdAt: orderDate,
    updatedAt: orderDate,
  });
}

async function resolveAssignedMemberId(
  organizationId: string,
  assignedMemberId: string | undefined,
  fallbackMemberId: string
) {
  if (!assignedMemberId) {
    return fallbackMemberId;
  }

  const targetMember = await db.query.member.findFirst({
    where: and(eq(member.id, assignedMemberId), eq(member.organizationId, organizationId)),
    columns: { id: true },
  });

  if (!targetMember) {
    throw new HttpError(400, "Assigned member does not exist in this organization");
  }

  return targetMember.id;
}

function buildInternalDeliveryInfo(input: {
  recipientName?: string;
  recipientPhone?: string;
  recipientAddress?: string;
  expectedDeliveryAt?: string;
}) {
  const recipientName = input.recipientName?.trim();
  const recipientPhone = input.recipientPhone?.trim();
  const recipientAddress = input.recipientAddress?.trim();
  const expectedDeliveryAt = input.expectedDeliveryAt?.trim();

  if (!recipientName && !recipientPhone && !recipientAddress && !expectedDeliveryAt) {
    return null;
  }

  return JSON.stringify({
    source: "internal_pos",
    recipientName: recipientName || null,
    recipientPhone: recipientPhone || null,
    recipientAddress: recipientAddress || null,
    expectedDeliveryAt: expectedDeliveryAt || null,
  });
}

function buildOrderStockTransactions(
  items: Array<{ productId: string; quantity: number }>,
  input: {
    organizationId: string;
    userId?: string;
    orderId: string;
    orderNumber: string;
    type: "in" | "out";
    notes: string;
    createdAt: Date;
  }
) {
  return items.map((item) => ({
    organizationId: input.organizationId,
    userId: input.userId,
    productId: item.productId,
    type: input.type,
    quantity: item.quantity,
    referenceType: "order",
    referenceId: input.orderId,
    notes: input.notes,
    createdAt: input.createdAt,
  }));
}

export async function listOrdersService(input: ListOrdersInput) {
  const {
    organizationId,
    page = 1,
    limit = 20,
    search,
    status,
    paymentStatus,
    shippingStatus,
    customerId,
    assignee = "all",
    assignedMemberId,
  } = input;
  const access = await resolveAccess(
    organizationId,
    input.userId,
    "order",
    "view"
  );
  const safePage = Number.isFinite(page) && page > 0 ? page : 1;
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, 100) : 20;
  const offset = (safePage - 1) * safeLimit;
  const filters = [eq(orders.organizationId, organizationId)];

  if (access.scope === "own") {
    const ownCondition = or(
      eq(orders.createdBy, access.userId),
      eq(orders.assignedTo, access.memberId)
    );
    if (ownCondition) {
      filters.push(ownCondition);
    }
  }

  if (status) {
    filters.push(eq(orders.status, status));
  }
  if (paymentStatus) {
    filters.push(eq(orders.paymentStatus, paymentStatus));
  }
  if (shippingStatus) {
    filters.push(eq(orders.shippingStatus, shippingStatus));
  }
  if (customerId) {
    filters.push(eq(orders.customerId, customerId));
  }
  if (assignedMemberId) {
    filters.push(eq(orders.assignedTo, assignedMemberId));
  }

  if (assignee === "me") {
    filters.push(eq(orders.assignedTo, access.memberId));
  } else if (assignee === "unassigned") {
    filters.push(isNull(orders.assignedTo));
  }

  const safeSearch = search?.trim();
  if (safeSearch) {
    const likeQuery = `%${safeSearch}%`;
    const customerSearchCondition = or(
      ilike(customers.name, likeQuery),
      ilike(customers.phone, likeQuery),
      ilike(customers.email, likeQuery)
    );
    const matchedCustomers = await db.query.customers.findMany({
      where: customerSearchCondition
        ? and(
            eq(customers.organizationId, organizationId),
            isNull(customers.deletedAt),
            customerSearchCondition
          )
        : and(eq(customers.organizationId, organizationId), isNull(customers.deletedAt)),
      columns: {
        id: true,
      },
      limit: 200,
    });
    const customerIds = matchedCustomers.map((item) => item.id);
    if (customerIds.length > 0) {
      const searchCondition = or(
        ilike(orders.orderNumber, likeQuery),
        ilike(orders.notes, likeQuery),
        inArray(orders.customerId, customerIds)
      );
      if (searchCondition) {
        filters.push(searchCondition);
      }
    } else {
      const searchCondition = or(
        ilike(orders.orderNumber, likeQuery),
        ilike(orders.notes, likeQuery)
      );
      if (searchCondition) {
        filters.push(searchCondition);
      }
    }
  }

  const listCondition = and(...filters);

  const orderRows = await db.query.orders.findMany({
    where: listCondition,
    orderBy: [desc(orders.createdAt)],
    limit: safeLimit,
    offset,
  });

  const orderIds = orderRows.map((order) => order.id);
  const customerIds = [
    ...new Set(
      orderRows
        .map((order) => order.customerId)
        .filter((value): value is string => typeof value === "string" && value.length > 0)
    ),
  ];

  const [itemRows, customerRows] = await Promise.all([
    orderIds.length
      ? db.query.orderItems.findMany({
          where: inArray(orderItems.orderId, orderIds),
          orderBy: [desc(orderItems.createdAt)],
        })
      : Promise.resolve([]),
    customerIds.length
      ? db.query.customers.findMany({
          where: and(
            eq(customers.organizationId, organizationId),
            isNull(customers.deletedAt),
            inArray(customers.id, customerIds)
          ),
          columns: {
            id: true,
            name: true,
            phone: true,
            email: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const itemsByOrderId = new Map<string, typeof itemRows>();
  for (const item of itemRows) {
    const bucket = itemsByOrderId.get(item.orderId) ?? [];
    bucket.push(item);
    itemsByOrderId.set(item.orderId, bucket);
  }

  const customerById = new Map(customerRows.map((item) => [item.id, item]));
  const data = orderRows.map((order) => ({
    ...order,
    items: itemsByOrderId.get(order.id) ?? [],
    customer: order.customerId ? (customerById.get(order.customerId) ?? null) : null,
  }));

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)` })
    .from(orders)
    .where(listCondition);

  return {
    data,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total: Number(total),
      totalPages: Math.ceil(Number(total) / safeLimit),
    },
  };
}

export async function createOrderService(input: CreateOrderInput) {
  const {
    organizationId,
    userId,
    customerId,
    assignedMemberId,
    source,
    salesChannel,
    paymentMethod,
    paymentStatus,
    shippingStatus,
    promotionCode,
    discountAmount = 0,
    shippingFee = 0,
    notes,
    recipientName,
    recipientPhone,
    recipientAddress,
    expectedDeliveryAt,
    items,
  } = input;
  const access = await resolveAccess(organizationId, userId, "order", "create");

  if (!items.length) {
    throw new HttpError(400, "Order must have at least one item");
  }

  const productIds = [...new Set(items.map((item) => item.productId))];
  const productRows = await db.query.products.findMany({
    where: and(
      eq(products.organizationId, organizationId),
      inArray(products.id, productIds),
      isNull(products.deletedAt)
    ),
    columns: {
      id: true,
      name: true,
      salePrice: true,
      listPrice: true,
      currentSellingPrice: true,
      promoPrice: true,
      promoStartAt: true,
      promoEndAt: true,
      minOrderQty: true,
      maxOrderQty: true,
      orderQtyStep: true,
      sku: true,
      unit: true,
      imageUrl: true,
    },
  });

  if (productRows.length !== productIds.length) {
    throw new HttpError(400, "One or more products are invalid for this organization");
  }

  if (customerId) {
    const customer = await db.query.customers.findFirst({
      where: and(
        eq(customers.id, customerId),
        eq(customers.organizationId, organizationId),
        isNull(customers.deletedAt)
      ),
      columns: { id: true },
    });

    if (!customer) {
      throw new HttpError(400, "Customer does not exist in this organization");
    }
  }

  if (!customerId && !recipientName?.trim()) {
    throw new HttpError(400, "recipientName is required for guest/internal manual orders");
  }

  if (shippingStatus && shippingStatus !== "pending") {
    throw new HttpError(400, "shippingStatus must be pending when creating a new order");
  }

  if (promotionCode && discountAmount > 0) {
    throw new HttpError(
      400,
      "Không thể áp dụng đồng thời mã khuyến mãi và giảm giá thủ công"
    );
  }

  const assignedTo = await resolveAssignedMemberId(
    organizationId,
    assignedMemberId,
    access.memberId
  );
  if (access.scope === "own" && assignedTo !== access.memberId) {
    throw new HttpError(403, "You cannot assign newly created orders to another member");
  }

  const productMap = new Map(productRows.map((product) => [product.id, product]));
  const computedItems = items.map((item) => {
    const product = productMap.get(item.productId);
    if (!product) {
      throw new HttpError(400, "Product not found");
    }

    const quantityRuleError = getQuantityRuleError(product, item.quantity);
    if (quantityRuleError) {
      throw new HttpError(400, `${product.name}: ${quantityRuleError}`);
    }

    const effectiveSellingPrice = resolveEffectiveSellingPrice(product);
    const unitPrice = item.unitPrice ?? effectiveSellingPrice;
    const subtotal = unitPrice * item.quantity;
    return {
      productId: item.productId,
      productName: product.name,
      productSku: product.sku,
      productUnit: product.unit,
      productImageUrl: product.imageUrl,
      quantity: item.quantity,
      unitPrice,
      listPrice: product.listPrice,
      sellingPrice: effectiveSellingPrice,
      discountAmount: Math.max((product.listPrice ?? effectiveSellingPrice) - unitPrice, 0),
      taxAmount: 0,
      priceSource: item.unitPrice !== undefined ? "manual_override" : resolvePriceSource(product),
      subtotal,
    };
  });

  const subtotal = computedItems.reduce((sum, item) => sum + item.subtotal, 0);
  let resolvedDiscountAmount = discountAmount;
  let appliedPromotionCode: string | null = null;
  let appliedPromotionName: string | null = null;

  if (promotionCode) {
    const resolvedPromotion = await resolvePromotionForOrder(
      organizationId,
      promotionCode,
      subtotal
    );
    resolvedDiscountAmount = resolvedPromotion.discountAmount;
    appliedPromotionCode = resolvedPromotion.promotion.code;
    appliedPromotionName = resolvedPromotion.promotion.name;
  }

  const total = subtotal - resolvedDiscountAmount + shippingFee;
  if (total < 0) {
    throw new HttpError(400, "Order total cannot be negative");
  }
  const now = new Date();
  const orderId = randomUUID();
  const orderNumber = generateOrderNumber();
  const deliveryInfo = buildInternalDeliveryInfo({
    recipientName,
    recipientPhone,
    recipientAddress,
    expectedDeliveryAt,
  });

  await db.transaction(async (tx) => {
    await tx.insert(orders).values({
      id: orderId,
      organizationId,
      customerId,
      orderNumber,
      status: "pending",
      paymentMethod,
      source: source ?? "internal_pos",
      salesChannel:
        salesChannel ??
        (source === "external_api" ? "external_api" : "internal_dashboard"),
      paymentStatus: paymentStatus ?? "pending",
      shippingStatus: shippingStatus ?? "pending",
      subtotal,
      discountAmount: resolvedDiscountAmount,
      promotionCode: appliedPromotionCode,
      promotionName: appliedPromotionName,
      itemDiscountTotal: computedItems.reduce((sum, item) => sum + item.discountAmount, 0),
      taxTotal: 0,
      shippingFee,
      total,
      notes,
      deliveryInfo,
      createdBy: access.userId,
      assignedTo,
      createdAt: now,
      updatedAt: now,
    });

    if (appliedPromotionCode) {
      await tx
        .update(promotions)
        .set({
          usedCount: sql`${promotions.usedCount} + 1`,
          updatedAt: now,
        })
        .where(
          and(
            eq(promotions.organizationId, organizationId),
            eq(promotions.code, appliedPromotionCode),
            isNull(promotions.deletedAt)
          )
        );
    }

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
      buildOrderStockTransactions(computedItems, {
        organizationId,
        userId: access.userId,
        orderId,
        orderNumber,
        type: "out",
        notes: `Create order ${orderNumber}`,
        createdAt: now,
      })
    );

    if (customerId) {
      await tx
        .update(customers)
        .set({
          lastPurchasedAt: now,
          updatedAt: now,
        })
        .where(and(eq(customers.id, customerId), eq(customers.organizationId, organizationId)));
    }

    if ((paymentStatus ?? "pending") === "paid") {
      await createIncomeIfMissingTx(tx, orderId, organizationId, access.userId);

      if (customerId) {
        await syncCustomerLoyaltyTx(tx, {
          createdBy: access.userId,
          organizationId,
          customerId,
          now,
          referenceId: orderId,
          referenceLabel: orderNumber,
          referenceType: "order",
        });
      }
    }
  });

  const created = await db.query.orders.findFirst({
    where: and(eq(orders.id, orderId), eq(orders.organizationId, organizationId)),
  });
  if (!created) {
    throw new HttpError(404, "Order not found after create");
  }
  const createdItems = await db.query.orderItems.findMany({
    where: eq(orderItems.orderId, created.id),
    orderBy: [desc(orderItems.createdAt)],
  });

  return { ...created, items: createdItems };
}

export async function initOrderGatewayPaymentService(input: InitOrderGatewayPaymentInput) {
  const access = await resolveAccess(input.organizationId, input.userId, "order", "update");
  const existing = await db.query.orders.findFirst({
    where: and(eq(orders.id, input.orderId), eq(orders.organizationId, input.organizationId)),
    columns: {
      id: true,
      organizationId: true,
      customerId: true,
      orderNumber: true,
      total: true,
      status: true,
      paymentStatus: true,
      paymentMethod: true,
      shippingStatus: true,
      isPublicOrder: true,
      createdBy: true,
      assignedTo: true,
    },
  });

  if (!existing) {
    throw new HttpError(404, "Order not found");
  }

  if (existing.isPublicOrder) {
    throw new HttpError(400, "Use public payment flow for public orders");
  }

  assertOwnScope(
    access.scope,
    { createdBy: existing.createdBy, assignedTo: existing.assignedTo },
    { userId: access.userId, memberId: access.memberId },
    "orders"
  );

  if (existing.status === "cancelled") {
    throw new HttpError(400, "Cancelled orders cannot be paid");
  }

  if (existing.paymentStatus === "paid") {
    throw new HttpError(400, "Order has already been paid");
  }

  const now = new Date();

  return db.transaction(async (tx) => {
    const lockedOrder = await lockInternalOrderTx(tx, {
      organizationId: input.organizationId,
      orderId: input.orderId,
    });

    if (!lockedOrder) {
      throw new HttpError(404, "Order not found");
    }

    const pendingPaymentTx = await tx.query.paymentTransactions.findFirst({
      where: and(
        eq(paymentTransactions.organizationId, input.organizationId),
        eq(paymentTransactions.orderId, input.orderId),
        eq(paymentTransactions.status, "pending")
      ),
      orderBy: [desc(paymentTransactions.initiatedAt)],
      columns: {
        id: true,
      },
    });

    if (pendingPaymentTx) {
      await failPendingInternalPaymentTransactionsTx(tx, {
        organizationId: input.organizationId,
        orderId: input.orderId,
        now,
        reason: "replaced_by_new_init",
      });
    }

    const providerTransactionId = generateProviderTransactionId();
    const paymentToken = buildPaymentToken(
      {
        organizationId: input.organizationId,
        orderId: input.orderId,
        provider: INTERNAL_PAYMENT_PROVIDER,
        providerTransactionId,
        exp: now.getTime() + INTERNAL_ORDER_PAYMENT_TTL_MS,
      },
      getPaymentSecret()
    );
    const paymentUrl = buildVnpayRedirectTarget({
      providerTransactionId,
      orderNumber: lockedOrder.orderNumber,
      total: lockedOrder.total,
      clientIp: input.clientIp,
    });

    await tx.insert(paymentTransactions).values({
      id: randomUUID(),
      organizationId: input.organizationId,
      orderId: input.orderId,
      provider: INTERNAL_PAYMENT_PROVIDER,
      providerTransactionId,
      paymentToken,
      amount: lockedOrder.total,
      currency: "VND",
      status: "pending",
      requestPayload: JSON.stringify({
        source: "internal_gateway_init",
        paymentUrl,
      }),
      initiatedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    await tx
      .update(orders)
      .set({
        paymentMethod: "gateway",
        paymentStatus: "pending",
        updatedAt: now,
      })
      .where(
        and(eq(orders.id, input.orderId), eq(orders.organizationId, input.organizationId))
      );

    return buildGatewayPaymentInitResponse({
      orderId: lockedOrder.id,
      orderNumber: lockedOrder.orderNumber,
      total: lockedOrder.total,
      paymentStatus: "pending",
      paymentToken,
      providerTransactionId,
      paymentUrl,
    });
  });
}

export async function getOrderByIdService(
  organizationId: string,
  userId: string | undefined,
  orderId: string
) {
  const access = await resolveAccess(organizationId, userId, "order", "view");

  const order = await db.query.orders.findFirst({
    where: and(eq(orders.id, orderId), eq(orders.organizationId, organizationId)),
  });

  if (!order) {
    throw new HttpError(404, "Order not found");
  }

  assertOwnScope(
    access.scope,
    { createdBy: order.createdBy, assignedTo: order.assignedTo },
    { userId: access.userId, memberId: access.memberId },
    "orders"
  );

  const [items, customer, assignedMember, workspace, timelineRows, latestPublicPaymentTx] =
    await Promise.all([
    db.query.orderItems.findMany({
      where: eq(orderItems.orderId, order.id),
      orderBy: [desc(orderItems.createdAt)],
    }),
    order.customerId
      ? db.query.customers.findFirst({
          where: and(
            eq(customers.id, order.customerId),
            eq(customers.organizationId, organizationId),
            isNull(customers.deletedAt)
          ),
          columns: {
            id: true,
            name: true,
            phone: true,
            email: true,
            address: true,
            notes: true,
          },
        })
      : Promise.resolve(null),
    order.assignedTo
      ? db
          .select({
            memberId: member.id,
            userId: user.id,
            name: user.name,
            email: user.email,
            role: member.role,
          })
          .from(member)
          .innerJoin(user, eq(member.userId, user.id))
          .where(and(eq(member.id, order.assignedTo), eq(member.organizationId, organizationId)))
          .then((rows) => rows[0] ?? null)
      : Promise.resolve(null),
    db.query.organization.findFirst({
      where: eq(organization.id, organizationId),
      columns: {
        id: true,
        name: true,
        slug: true,
        logo: true,
      },
    }),
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        beforeData: auditLogs.beforeData,
        afterData: auditLogs.afterData,
        createdAt: auditLogs.createdAt,
        actorUserId: auditLogs.actorUserId,
        actorName: user.name,
      })
      .from(auditLogs)
      .leftJoin(user, eq(auditLogs.actorUserId, user.id))
      .where(
        and(
          eq(auditLogs.organizationId, organizationId),
          eq(auditLogs.entityType, "order"),
          eq(auditLogs.entityId, order.id)
        )
      )
      .orderBy(desc(auditLogs.createdAt)),
    order.isPublicOrder
      ? db.query.paymentTransactions.findFirst({
          where: and(
            eq(paymentTransactions.organizationId, organizationId),
            eq(paymentTransactions.orderId, order.id)
          ),
          orderBy: [desc(paymentTransactions.initiatedAt)],
          columns: {
            provider: true,
            providerTransactionId: true,
            status: true,
            initiatedAt: true,
          },
        })
      : Promise.resolve(null),
  ]);

  const publicPayment =
    order.isPublicOrder && latestPublicPaymentTx
      ? {
          provider: latestPublicPaymentTx.provider,
          providerTransactionId: latestPublicPaymentTx.providerTransactionId,
          status: latestPublicPaymentTx.status,
          initiatedAt: latestPublicPaymentTx.initiatedAt,
        }
      : null;

  return {
    ...order,
    items,
    customer,
    assignedMember,
    organization: workspace
      ? {
          id: workspace.id,
          name: workspace.name,
          slug: workspace.slug,
          logo: workspace.logo,
        }
      : null,
    publicPayment,
    timeline: timelineRows,
  };
}

export async function getInternalOrderPaymentRedirectContext(
  providerTransactionId: string
): Promise<PaymentRedirectContext | null> {
  const paymentTx = await db.query.paymentTransactions.findFirst({
    where: and(
      eq(paymentTransactions.provider, INTERNAL_PAYMENT_PROVIDER),
      eq(paymentTransactions.providerTransactionId, providerTransactionId)
    ),
    columns: {
      orderId: true,
      organizationId: true,
    },
  });

  if (!paymentTx) {
    return null;
  }

  const order = await db.query.orders.findFirst({
    where: and(
      eq(orders.id, paymentTx.orderId),
      eq(orders.organizationId, paymentTx.organizationId),
      eq(orders.isPublicOrder, false)
    ),
    columns: {
      id: true,
      orderNumber: true,
      paymentStatus: true,
    },
  });

  if (!order) {
    return null;
  }

  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    paymentStatus: order.paymentStatus as PaymentStatus,
  };
}

export async function confirmInternalOrderPaymentByTokenService(
  paymentToken: string,
  status: PaymentCallbackStatus,
  providerTransactionId: string,
  callbackPayload?: unknown
) {
  const payload = verifyPaymentToken(paymentToken, getPaymentSecret());

  if (payload.provider !== INTERNAL_PAYMENT_PROVIDER) {
    throw new HttpError(400, "Payment provider mismatch");
  }

  if (providerTransactionId !== payload.providerTransactionId) {
    throw new HttpError(400, "Payment transaction mismatch");
  }

  const targetPaymentStatus = status === "paid" ? "paid" : "failed";
  const now = new Date();

  const updated = await db.transaction(async (tx) => {
    const lockedOrder = await lockInternalOrderTx(tx, {
      organizationId: payload.organizationId,
      orderId: payload.orderId,
    });

    if (!lockedOrder) {
      throw new HttpError(404, "Order not found for payment callback");
    }

    const getCurrentOrderStatus = async () => {
      const order = await tx.query.orders.findFirst({
        where: and(
          eq(orders.id, payload.orderId),
          eq(orders.organizationId, payload.organizationId),
          eq(orders.isPublicOrder, false)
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
        throw new HttpError(404, "Order not found for payment callback");
      }

      return order;
    };

    const existingPaymentTx = await tx.query.paymentTransactions.findFirst({
      where: and(
        eq(paymentTransactions.orderId, payload.orderId),
        eq(paymentTransactions.organizationId, payload.organizationId),
        eq(paymentTransactions.provider, INTERNAL_PAYMENT_PROVIDER),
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
        callbackPayload: JSON.stringify(
          callbackPayload ?? {
            paymentToken,
            provider: INTERNAL_PAYMENT_PROVIDER,
            providerTransactionId,
            status,
          }
        ),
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
      status === "paid" && ["draft", "pending"].includes(lockedOrder.status)
        ? "confirmed"
        : lockedOrder.status;

    const [updatedOrder] = await tx
      .update(orders)
      .set({
        status: nextStatus,
        paymentStatus:
          lockedOrder.paymentStatus === "paid" && status === "failed"
            ? lockedOrder.paymentStatus
            : targetPaymentStatus,
        paymentMethod: "gateway",
        updatedAt: now,
      })
      .where(
        and(
          eq(orders.id, payload.orderId),
          eq(orders.organizationId, payload.organizationId),
          eq(orders.isPublicOrder, false)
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

    if (targetPaymentStatus === "paid") {
      await createIncomeIfMissingTx(tx, payload.orderId, payload.organizationId);

      if (lockedOrder.customerId) {
        await syncCustomerLoyaltyTx(tx, {
          organizationId: payload.organizationId,
          customerId: lockedOrder.customerId,
          now,
          referenceId: payload.orderId,
          referenceLabel: lockedOrder.orderNumber,
          referenceType: "order",
        });
      }
    }

    return updatedOrder;
  });

  if (!updated) {
    throw new HttpError(404, "Order not found for payment callback");
  }

  return updated;
}

export async function confirmInternalOrderPaymentByProviderTransactionService(input: {
  providerTransactionId: string;
  status: PaymentCallbackStatus;
  callbackPayload?: unknown;
}) {
  const paymentTx = await db.query.paymentTransactions.findFirst({
    where: and(
      eq(paymentTransactions.provider, INTERNAL_PAYMENT_PROVIDER),
      eq(paymentTransactions.providerTransactionId, input.providerTransactionId)
    ),
    columns: {
      paymentToken: true,
    },
  });

  if (!paymentTx) {
    throw new HttpError(404, "Payment transaction not found");
  }

  if (!paymentTx.paymentToken) {
    throw new HttpError(400, "Payment transaction is missing payment token");
  }

  return confirmInternalOrderPaymentByTokenService(
    paymentTx.paymentToken,
    input.status,
    input.providerTransactionId,
    input.callbackPayload
  );
}

export async function updateOrderStatusService(input: UpdateOrderStatusInput) {
  const { organizationId, userId, orderId, status, paymentStatus, shippingStatus, notes } =
    input;
  const access = await resolveAccess(organizationId, userId, "order", "update");

  const existing = await db.query.orders.findFirst({
    where: and(eq(orders.id, orderId), eq(orders.organizationId, organizationId)),
  });

  if (!existing) {
    throw new HttpError(404, "Order not found");
  }

  assertOwnScope(
    access.scope,
    { createdBy: existing.createdBy, assignedTo: existing.assignedTo },
    { userId: access.userId, memberId: access.memberId },
    "orders"
  );

  const existingItems = await db.query.orderItems.findMany({
    where: eq(orderItems.orderId, existing.id),
    orderBy: [desc(orderItems.createdAt)],
  });

  if (
    status &&
    !canTransition(existing.status as OrderStatus, status, orderStatusTransitions)
  ) {
    throw new HttpError(400, `Invalid status transition: ${existing.status} -> ${status}`);
  }

  if (
    shippingStatus &&
    !canTransition(
      existing.shippingStatus as ShippingStatus,
      shippingStatus,
      shippingStatusTransitions
    )
  ) {
    throw new HttpError(
      400,
      `Invalid shipping transition: ${existing.shippingStatus} -> ${shippingStatus}`
    );
  }

  const nextStatus = status ?? (existing.status as OrderStatus);
  const nextPaymentStatus = paymentStatus ?? (existing.paymentStatus as PaymentStatus);
  let nextShippingStatus = shippingStatus ?? (existing.shippingStatus as ShippingStatus);
  const countedPromotionBefore = shouldCountPromotionUsage({
    promotionCode: existing.promotionCode,
    status: existing.status as OrderStatus,
    paymentStatus: existing.paymentStatus as PaymentStatus,
  });
  const countedPromotionAfter = shouldCountPromotionUsage({
    promotionCode: existing.promotionCode,
    status: nextStatus,
    paymentStatus: nextPaymentStatus,
  });

  if (
    nextStatus === "cancelled" &&
    shippingStatus === undefined &&
    nextShippingStatus !== "cancelled" &&
    nextShippingStatus !== "returned"
  ) {
    if (
      !canTransition(
        existing.shippingStatus as ShippingStatus,
        "cancelled",
        shippingStatusTransitions
      )
    ) {
      throw new HttpError(
        400,
        `Invalid shipping transition: ${existing.shippingStatus} -> cancelled`
      );
    }

    nextShippingStatus = "cancelled";
  }

  if (nextStatus === "completed" && nextShippingStatus !== "completed") {
    throw new HttpError(400, "Order can only be completed after shipping is completed");
  }

  if (nextStatus === "completed" && nextPaymentStatus !== "paid") {
    throw new HttpError(400, "Order can only be completed after payment is marked as paid");
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    const stockState = await getReferenceStockMovementState(
      organizationId,
      "order",
      existing.id,
      tx
    );

    if (
      !stockState.hasOutbound &&
      shippingStatus === "shipping" &&
      (existing.shippingStatus as ShippingStatus) === "pending"
    ) {
      await createStockTransactionsTx(
        tx,
        buildOrderStockTransactions(existingItems, {
          organizationId,
          userId: access.userId,
          orderId: existing.id,
          orderNumber: existing.orderNumber,
          type: "out",
          notes: `Shipping order ${existing.orderNumber}`,
          createdAt: now,
        })
      );
    }

    if (
      stockState.hasOutbound &&
      !stockState.hasInbound &&
      (
        nextStatus === "cancelled" ||
        nextShippingStatus === "cancelled" ||
        nextShippingStatus === "returned"
      )
    ) {
      await createStockTransactionsTx(
        tx,
        buildOrderStockTransactions(existingItems, {
          organizationId,
          userId: access.userId,
          orderId: existing.id,
          orderNumber: existing.orderNumber,
          type: "in",
          notes: `Return/cancel order ${existing.orderNumber}`,
          createdAt: now,
        })
      );
    }

    await tx
      .update(orders)
      .set({
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
        shippingStatus: nextShippingStatus,
        notes: notes ?? existing.notes,
        updatedAt: now,
      })
      .where(and(eq(orders.id, existing.id), eq(orders.organizationId, organizationId)));

    if (countedPromotionBefore && !countedPromotionAfter && existing.promotionCode) {
      await tx
        .update(promotions)
        .set({
          usedCount: sql`greatest(${promotions.usedCount} - 1, 0)`,
          updatedAt: now,
        })
        .where(
          and(
            eq(promotions.organizationId, organizationId),
            eq(promotions.code, existing.promotionCode),
            isNull(promotions.deletedAt)
          )
        );
    }

    if (paymentStatus === "paid" && existing.paymentStatus !== "paid") {
      await createIncomeIfMissingTx(tx, existing.id, organizationId, access.userId);
    }

    if (
      existing.customerId &&
      (existing.paymentStatus !== nextPaymentStatus || existing.status !== nextStatus)
    ) {
      await syncCustomerLoyaltyTx(tx, {
        createdBy: access.userId,
        organizationId,
        customerId: existing.customerId,
        now,
        referenceId: existing.id,
        referenceLabel: existing.orderNumber,
        referenceType: "order",
      });
    }

    if (
      nextStatus !== existing.status ||
      nextPaymentStatus !== existing.paymentStatus ||
      nextShippingStatus !== existing.shippingStatus
    ) {
      await createAuditLogTx(tx, {
        organizationId,
        actorUserId: access.userId,
        action: "order.status_changed",
        entityType: "order",
        entityId: existing.id,
        beforeData: {
          status: existing.status,
          paymentStatus: existing.paymentStatus,
          shippingStatus: existing.shippingStatus,
        },
        afterData: {
          status: nextStatus,
          paymentStatus: nextPaymentStatus,
          shippingStatus: nextShippingStatus,
        },
        createdAt: now,
      });
    }
  });

  const updated = await db.query.orders.findFirst({
    where: and(eq(orders.id, existing.id), eq(orders.organizationId, organizationId)),
  });
  if (!updated) {
    throw new HttpError(404, "Order not found after update");
  }
  const updatedItems = await db.query.orderItems.findMany({
    where: eq(orderItems.orderId, updated.id),
    orderBy: [desc(orderItems.createdAt)],
  });

  return { ...updated, items: updatedItems };
}

import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "../../db";
import { env } from "../../config/env";
import {
  auditLogs,
  customers,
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
import { getReceivableByOrderId, syncReceivableForOrderTx } from "../../lib/ar-ap";
import { createAuditLogTx } from "../../lib/audit-log";
import { HttpError } from "../../lib/http-error";
import { unaccentIlike } from "../../lib/sql-helpers";
import {
  createOrderIncomeIfMissingTx,
  createOrderRefundExpenseIfMissingTx,
} from "../../lib/order-income";
import { safeRefreshOrderDailyMetrics } from "../../lib/order-daily-metrics";
import { calculateOrderTotals } from "../../lib/tax";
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
import { buildInternalDeliveryInfo } from "./order.delivery";
import {
  buildOrderStockTransactions,
  canTransition,
  paymentStatusTransitions,
  generateOrderNumber,
  orderStatusTransitions,
  type OrderStatus,
  type PaymentStatus,
  resolveAssignedMemberId,
  shippingStatusTransitions,
  type ShippingStatus,
  shouldCountPromotionUsage,
} from "./order.shared";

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

type ReturnOrderInput = {
  organizationId: string;
  userId?: string;
  orderId: string;
  reason: string;
};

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
      unaccentIlike(customers.name, likeQuery),
      unaccentIlike(customers.phone, likeQuery),
      unaccentIlike(customers.email, likeQuery)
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
        unaccentIlike(orders.orderNumber, likeQuery),
        unaccentIlike(orders.notes, likeQuery),
        inArray(orders.customerId, customerIds)
      );
      if (searchCondition) {
        filters.push(searchCondition);
      }
    } else {
      const searchCondition = or(
        unaccentIlike(orders.orderNumber, likeQuery),
        unaccentIlike(orders.notes, likeQuery)
      );
      if (searchCondition) {
        filters.push(searchCondition);
      }
    }
  }

  const listCondition = and(...filters);

  const orderRows = await db.query.orders.findMany({
    where: listCondition,
    // Stable pagination tiebreaker — see customer.service.ts.
    orderBy: [desc(orders.createdAt), asc(orders.id)],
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

  const { taxTotal, total } = calculateOrderTotals({
    subtotal,
    discountAmount: resolvedDiscountAmount,
    shippingFee,
  });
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
      taxTotal,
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
      // Atomic conditional increment: chỉ tăng usedCount khi chưa chạm usage_limit.
      // Tránh race khi 2 đơn cùng dùng code ở thời điểm gần hết lượt → cả 2
      // đều pass engine check rồi cùng increment → vượt limit. RETURNING id để
      // detect khi UPDATE không hit row nào (limit đã chạm trong race window).
      const incremented = await tx
        .update(promotions)
        .set({
          usedCount: sql`${promotions.usedCount} + 1`,
          updatedAt: now,
        })
        .where(
          and(
            eq(promotions.organizationId, organizationId),
            eq(promotions.code, appliedPromotionCode),
            isNull(promotions.deletedAt),
            sql`(${promotions.usageLimit} IS NULL OR ${promotions.usedCount} < ${promotions.usageLimit})`
          )
        )
        .returning({ id: promotions.id });

      if (incremented.length === 0) {
        throw new HttpError(
          409,
          "Mã khuyến mãi vừa hết lượt sử dụng. Vui lòng bỏ mã và thử lại."
        );
      }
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
      await createOrderIncomeIfMissingTx(tx, {
        organizationId,
        orderId,
        userId: access.userId,
      });

      if (env.LOYALTY_ENABLED && customerId) {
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

    await syncReceivableForOrderTx(tx, {
      organizationId,
      orderId,
      userId: access.userId,
      now,
    });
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

  await safeRefreshOrderDailyMetrics({ organizationId, date: now });

  return { ...created, items: createdItems };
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

  const [items, customer, assignedMember, workspace, timelineRows, latestPublicPaymentTx, receivable] =
    await Promise.all([
    db.query.orderItems.findMany({
      where: eq(orderItems.orderId, order.id),
      orderBy: [desc(orderItems.createdAt)],
    }),
    order.customerId
      ? db.query.customers.findFirst({
          // Cố tình KHÔNG filter deletedAt: order detail vẫn cần hiển thị tên
          // khách dù khách đã bị soft-delete. UI sẽ render badge "đã xóa" dựa
          // vào deletedAt field. Tránh case order trở thành "Khách lẻ" sai.
          where: and(
            eq(customers.id, order.customerId),
            eq(customers.organizationId, organizationId)
          ),
          columns: {
            id: true,
            name: true,
            phone: true,
            email: true,
            address: true,
            notes: true,
            deletedAt: true,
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
    getReceivableByOrderId(organizationId, order.id),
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
    receivable,
    timeline: timelineRows,
  };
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

  // Payment status transition guard — chặn double-refund + reset trạng thái
  // terminal. `refunded` không thể chuyển sang refunded lần 2 hoặc trở lại paid.
  if (
    paymentStatus &&
    !canTransition(
      existing.paymentStatus as PaymentStatus,
      paymentStatus,
      paymentStatusTransitions
    )
  ) {
    throw new HttpError(
      400,
      `Không thể chuyển payment status: ${existing.paymentStatus} → ${paymentStatus}`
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
      await createOrderIncomeIfMissingTx(tx, {
        organizationId,
        orderId: existing.id,
        userId: access.userId,
      });
    }

    if (
      env.LOYALTY_ENABLED &&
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

    await syncReceivableForOrderTx(tx, {
      organizationId,
      orderId: existing.id,
      userId: access.userId,
      now,
    });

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

  await safeRefreshOrderDailyMetrics({
    organizationId,
    date: existing.createdAt,
  });

  return { ...updated, items: updatedItems };
}

export async function returnOrderService(input: ReturnOrderInput) {
  const { organizationId, userId, orderId, reason } = input;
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

  if (existing.status === "cancelled") {
    throw new HttpError(400, "Cancelled orders cannot be returned");
  }

  if (existing.shippingStatus === "cancelled" || existing.shippingStatus === "returned") {
    throw new HttpError(400, "Order has already been cancelled or returned");
  }

  const existingItems = await db.query.orderItems.findMany({
    where: eq(orderItems.orderId, existing.id),
    orderBy: [desc(orderItems.createdAt)],
  });

  const now = new Date();
  const nextPaymentStatus: PaymentStatus =
    existing.paymentStatus === "paid" ? "refunded" : (existing.paymentStatus as PaymentStatus);
  const countedPromotionBefore = shouldCountPromotionUsage({
    promotionCode: existing.promotionCode,
    status: existing.status as OrderStatus,
    paymentStatus: existing.paymentStatus as PaymentStatus,
  });
  const countedPromotionAfter = shouldCountPromotionUsage({
    promotionCode: existing.promotionCode,
    status: existing.status as OrderStatus,
    paymentStatus: nextPaymentStatus,
  });

  await db.transaction(async (tx) => {
    const stockState = await getReferenceStockMovementState(
      organizationId,
      "order",
      existing.id,
      tx
    );

    if (!stockState.hasOutbound) {
      throw new HttpError(400, "Order cannot be returned before stock has been issued");
    }

    if (stockState.hasInbound) {
      throw new HttpError(400, "Order has already been returned");
    }

    await createStockTransactionsTx(
      tx,
      buildOrderStockTransactions(existingItems, {
        organizationId,
        userId: access.userId,
        orderId: existing.id,
        orderNumber: existing.orderNumber,
        type: "in",
        notes: `Return order ${existing.orderNumber}`,
        createdAt: now,
      })
    );

    if (existing.paymentStatus === "paid") {
      await createOrderRefundExpenseIfMissingTx(tx, {
        organizationId,
        orderId: existing.id,
        userId: access.userId,
        reason,
        now,
      });
    }

    await tx
      .update(orders)
      .set({
        shippingStatus: "returned",
        paymentStatus: nextPaymentStatus,
        refundReason: reason,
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

    if (env.LOYALTY_ENABLED && existing.customerId) {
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

    await syncReceivableForOrderTx(tx, {
      organizationId,
      orderId: existing.id,
      userId: access.userId,
      now,
    });

    await createAuditLogTx(tx, {
      organizationId,
      actorUserId: access.userId,
      action: "order.returned",
      entityType: "order",
      entityId: existing.id,
      beforeData: {
        paymentStatus: existing.paymentStatus,
        shippingStatus: existing.shippingStatus,
        refundReason: existing.refundReason,
      },
      afterData: {
        paymentStatus: nextPaymentStatus,
        shippingStatus: "returned",
        refundReason: reason,
      },
      createdAt: now,
    });
  });

  const updated = await db.query.orders.findFirst({
    where: and(eq(orders.id, existing.id), eq(orders.organizationId, organizationId)),
  });
  if (!updated) {
    throw new HttpError(404, "Order not found after return");
  }
  const updatedItems = await db.query.orderItems.findMany({
    where: eq(orderItems.orderId, updated.id),
    orderBy: [desc(orderItems.createdAt)],
  });

  await safeRefreshOrderDailyMetrics({
    organizationId,
    date: existing.createdAt,
  });

  return { ...updated, items: updatedItems };
}

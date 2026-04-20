import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  customers,
  incomes,
  orderItems,
  orders,
  products,
  stockTransactions,
} from "../../db/schema";
import { assertOwnScope, resolveAccess } from "../../lib/access-control";
import { HttpError } from "../../lib/http-error";

type OrderStatus = "draft" | "pending" | "confirmed" | "completed" | "cancelled";
type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
type ShippingStatus = "pending" | "shipping" | "completed" | "cancelled" | "returned";

type CreateOrderItemInput = {
  productId: string;
  quantity: number;
  unitPrice?: number;
};

type CreateOrderInput = {
  organizationId: string;
  userId?: string;
  customerId?: string;
  paymentMethod?: string;
  paymentStatus?: PaymentStatus;
  shippingStatus?: ShippingStatus;
  discountAmount?: number;
  shippingFee?: number;
  notes?: string;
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

type ListOrdersInput = {
  organizationId: string;
  userId?: string;
  page?: number;
  limit?: number;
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

function generateOrderNumber() {
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `OD-${stamp}-${suffix}`;
}

async function getCurrentStockByProductIds(
  organizationId: string,
  productIds: string[]
) {
  if (!productIds.length) {
    return new Map<string, number>();
  }

  const rows = await db
    .select({
      productId: stockTransactions.productId,
      quantity: sql<number>`COALESCE(SUM(${stockTransactions.quantity}), 0)`,
    })
    .from(stockTransactions)
    .where(
      and(
        eq(stockTransactions.organizationId, organizationId),
        inArray(stockTransactions.productId, productIds)
      )
    )
    .groupBy(stockTransactions.productId);

  const map = new Map<string, number>();
  for (const row of rows) {
    map.set(row.productId, Number(row.quantity));
  }
  return map;
}

async function createIncomeIfMissing(orderId: string, organizationId: string, userId?: string) {
  const existing = await db.query.incomes.findFirst({
    where: and(eq(incomes.referenceId, orderId), eq(incomes.categoryId, "orders")),
    columns: { id: true },
  });

  if (existing) {
    return;
  }

  const order = await db.query.orders.findFirst({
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
  await db.insert(incomes).values({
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

export async function listOrdersService(input: ListOrdersInput) {
  const { organizationId, page = 1, limit = 20 } = input;
  const access = await resolveAccess(
    organizationId,
    input.userId,
    "order",
    "view"
  );
  const safePage = Number.isFinite(page) && page > 0 ? page : 1;
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, 100) : 20;
  const offset = (safePage - 1) * safeLimit;

  const listCondition =
    access.scope === "all"
      ? eq(orders.organizationId, organizationId)
      : and(
          eq(orders.organizationId, organizationId),
          or(eq(orders.createdBy, access.userId), eq(orders.assignedTo, access.memberId))
        );

  const orderRows = await db.query.orders.findMany({
    where: listCondition,
    orderBy: [desc(orders.createdAt)],
    limit: safeLimit,
    offset,
  });

  const data = await Promise.all(
    orderRows.map(async (order) => {
      const items = await db.query.orderItems.findMany({
        where: eq(orderItems.orderId, order.id),
        orderBy: [desc(orderItems.createdAt)],
      });
      return { ...order, items };
    })
  );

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
    paymentMethod,
    paymentStatus,
    shippingStatus,
    discountAmount = 0,
    shippingFee = 0,
    notes,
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

  const productMap = new Map(productRows.map((product) => [product.id, product]));
  const computedItems = items.map((item) => {
    const product = productMap.get(item.productId);
    if (!product) {
      throw new HttpError(400, "Product not found");
    }

    const unitPrice = item.unitPrice ?? product.salePrice ?? 0;
    const subtotal = unitPrice * item.quantity;
    return {
      productId: item.productId,
      productName: product.name,
      quantity: item.quantity,
      unitPrice,
      subtotal,
    };
  });

  const subtotal = computedItems.reduce((sum, item) => sum + item.subtotal, 0);
  const total = subtotal - discountAmount + shippingFee;
  if (total < 0) {
    throw new HttpError(400, "Order total cannot be negative");
  }
  const now = new Date();
  const orderId = randomUUID();
  const orderNumber = generateOrderNumber();

  await db.transaction(async (tx) => {
    await tx.insert(orders).values({
      id: orderId,
      organizationId,
      customerId,
      orderNumber,
      status: "pending",
      paymentMethod,
      paymentStatus: paymentStatus ?? "pending",
      shippingStatus: shippingStatus ?? "pending",
      subtotal,
      discountAmount,
      shippingFee,
      total,
      notes,
      createdBy: access.userId,
      assignedTo: access.memberId,
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(orderItems).values(
      computedItems.map((item) => ({
        id: randomUUID(),
        orderId,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.subtotal,
        createdAt: now,
      }))
    );
  });

  if ((paymentStatus ?? "pending") === "paid") {
    await createIncomeIfMissing(orderId, organizationId, access.userId);
  }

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

  const now = new Date();
  await db.transaction(async (tx) => {
    if (
      shippingStatus === "shipping" &&
      (existing.shippingStatus as ShippingStatus) === "pending"
    ) {
      const productIds = [...new Set(existingItems.map((item) => item.productId))];
      const stockByProductId = await getCurrentStockByProductIds(
        organizationId,
        productIds
      );

      for (const item of existingItems) {
        const available = stockByProductId.get(item.productId) ?? 0;
        if (available < item.quantity) {
          throw new HttpError(
            409,
            `Insufficient stock for product ${item.productId}: need ${item.quantity}, available ${available}`
          );
        }
      }

      await tx.insert(stockTransactions).values(
        existingItems.map((item) => ({
          id: randomUUID(),
          organizationId,
          productId: item.productId,
          type: "out",
          quantity: -Math.abs(item.quantity),
          referenceType: "order",
          referenceId: existing.id,
          notes: `Shipping order ${existing.orderNumber}`,
          createdBy: access.userId,
          createdAt: now,
        }))
      );
    }

    if (
      (shippingStatus === "cancelled" || shippingStatus === "returned") &&
      (existing.shippingStatus as ShippingStatus) === "shipping"
    ) {
      await tx.insert(stockTransactions).values(
        existingItems.map((item) => ({
          id: randomUUID(),
          organizationId,
          productId: item.productId,
          type: "in",
          quantity: Math.abs(item.quantity),
          referenceType: "order",
          referenceId: existing.id,
          notes: `Return/cancel order ${existing.orderNumber}`,
          createdBy: access.userId,
          createdAt: now,
        }))
      );
    }

    await tx
      .update(orders)
      .set({
        status: status ?? existing.status,
        paymentStatus: paymentStatus ?? existing.paymentStatus,
        shippingStatus: shippingStatus ?? existing.shippingStatus,
        notes: notes ?? existing.notes,
        updatedAt: now,
      })
      .where(and(eq(orders.id, existing.id), eq(orders.organizationId, organizationId)));
  });

  if (paymentStatus === "paid" && existing.paymentStatus !== "paid") {
    await createIncomeIfMissing(existing.id, organizationId, access.userId);
  }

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

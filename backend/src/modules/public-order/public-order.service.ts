import { createHmac, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  categories,
  incomes,
  orderItems,
  orders,
  organization,
  products,
} from "../../db/schema";
import { env } from "../../config/env";
import { HttpError } from "../../lib/http-error";
import {
  getQuantityRuleError,
  resolveEffectiveSellingPrice,
  resolvePriceSource,
} from "../product/product-pricing";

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
  exp: number;
};

const PAYMENT_TOKEN_TTL_MS = 15 * 60 * 1000;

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
  if (!payload.organizationId || !payload.orderId || typeof payload.exp !== "number") {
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
  organizationId: string,
  orderId: string
) {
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
    createdBy: null,
    createdAt: orderDate,
    updatedAt: orderDate,
  });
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
  const order = await db.query.orders.findFirst({
    where: and(
      eq(orders.id, orderId),
      eq(orders.organizationId, org.id),
      eq(orders.isPublicOrder, true)
    ),
    columns: {
      id: true,
      orderNumber: true,
      paymentStatus: true,
      total: true,
    },
  });

  if (!order) {
    throw new HttpError(404, "Public order not found");
  }

  const paymentToken = buildPaymentToken({
    organizationId: org.id,
    orderId: order.id,
    exp: Date.now() + PAYMENT_TOKEN_TTL_MS,
  });

  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    total: order.total,
    paymentStatus: order.paymentStatus,
    paymentToken,
    expiresInSeconds: Math.floor(PAYMENT_TOKEN_TTL_MS / 1000),
  };
}

export async function confirmPublicPaymentByTokenService(
  paymentToken: string,
  status: PaymentCallbackStatus
) {
  const payload = verifyPaymentToken(paymentToken);
  const targetPaymentStatus = status === "paid" ? "paid" : "failed";
  const now = new Date();

  const [updated] = await db
    .update(orders)
    .set({
      status:
        status === "paid"
          ? sql`CASE WHEN ${orders.status} IN ('draft', 'pending') THEN 'confirmed' ELSE ${orders.status} END`
          : orders.status,
      paymentStatus: targetPaymentStatus,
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
      paymentStatus: orders.paymentStatus,
      updatedAt: orders.updatedAt,
    });

  if (!updated) {
    throw new HttpError(404, "Public order not found for payment callback");
  }

  if (targetPaymentStatus === "paid") {
    await createIncomeIfMissingForOrder(payload.organizationId, payload.orderId);
  }

  return updated;
}

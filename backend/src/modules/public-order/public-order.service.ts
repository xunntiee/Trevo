import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "../../db";
import {
  categories,
  orderItems,
  orders,
  organization,
  products,
} from "../../db/schema";
import { HttpError } from "../../lib/http-error";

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
        salePrice: true,
        unit: true,
      },
      orderBy: [desc(products.createdAt)],
    }),
  ]);

  const categoryNameById = new Map(categoryRows.map((item) => [item.id, item.name]));
  const mappedProducts = productRows.map((item) => ({
    id: item.id,
    name: item.name,
    salePrice: item.salePrice,
    unit: item.unit,
    sku: item.sku,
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
      salePrice: true,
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

    const subtotal = product.salePrice * item.quantity;
    return {
      productId: item.productId,
      productName: product.name,
      quantity: item.quantity,
      unitPrice: product.salePrice,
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
      subtotal,
      discountAmount: 0,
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
        quantity: item.quantity,
        unitPrice: item.unitPrice,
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


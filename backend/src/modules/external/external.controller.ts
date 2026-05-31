import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import { cache } from "../../lib/cache";
import {
  buildExternalCategoriesCacheKey,
  buildExternalProductsCacheKey,
  catalogCacheTtls,
} from "../../lib/catalog-cache";
import { listCategoriesService, getCategoryByIdService } from "../category/category.service";
import { createCustomerService, listCustomersService, getCustomerByIdService } from "../customer/customer.service";
import { createOrderService, listOrdersService, getOrderByIdService, updateOrderStatusService } from "../order/order.service";
import { listProductsService, getProductByIdService } from "../product/product.service";
import { getStockQuantitiesService } from "../stock/stock.service";
import {
  createExternalCustomerBodySchema,
  createExternalOrderBodySchema,
  getExternalCategoryParamsSchema,
  getExternalCustomerParamsSchema,
  getExternalOrderParamsSchema,
  getExternalProductParamsSchema,
  getExternalStockQuerySchema,
  listExternalCustomersQuerySchema,
  listExternalOrdersQuerySchema,
  listExternalProductsQuerySchema,
  updateExternalOrderStatusBodySchema,
} from "./external.validation";

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

export const listExternalProductsController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof listExternalProductsQuerySchema>;
  const cacheKey = buildExternalProductsCacheKey(req.organizationId!, {
    search: query.search,
    categoryId: query.categoryId,
    page: query.page,
    limit: query.limit,
  });
  const cached = await cache.getJson<Awaited<ReturnType<typeof listProductsService>>>(cacheKey);

  if (cached) {
    sendSuccess(res, cached.data, { meta: cached.pagination });
    return;
  }

  const data = await listProductsService({
    organizationId: req.organizationId!,
    userId: req.userId,
    search: query.search,
    categoryId: query.categoryId,
    page: query.page,
    limit: query.limit,
    includeInactive: false,
  });

  await cache.setJson(cacheKey, data, catalogCacheTtls.externalProducts);
  sendSuccess(res, data.data, { meta: data.pagination });
};

export const getExternalProductController: RequestHandler = async (req, res) => {
  const { id } = req.params as z.infer<typeof getExternalProductParamsSchema>;

  const data = await getProductByIdService(req.organizationId!, req.userId, id);

  sendSuccess(res, data);
};

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export const listExternalCategoriesController: RequestHandler = async (req, res) => {
  const cacheKey = buildExternalCategoriesCacheKey(req.organizationId!);
  const cached = await cache.getJson<Awaited<ReturnType<typeof listCategoriesService>>>(cacheKey);

  if (cached) {
    sendSuccess(res, cached);
    return;
  }

  const data = await listCategoriesService(req.organizationId!, req.userId);

  await cache.setJson(cacheKey, data, catalogCacheTtls.externalCategories);
  sendSuccess(res, data);
};

export const getExternalCategoryController: RequestHandler = async (req, res) => {
  const { id } = req.params as z.infer<typeof getExternalCategoryParamsSchema>;

  const data = await getCategoryByIdService(req.organizationId!, req.userId, id);

  sendSuccess(res, data);
};

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export const createExternalOrderController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof createExternalOrderBodySchema>;

  const data = await createOrderService({
    organizationId: req.organizationId!,
    userId: req.userId,
    customerId: body.customerId,
    assignedMemberId: body.assignedMemberId,
    source: "external_api",
    salesChannel: "external_api",
    paymentMethod: body.paymentMethod,
    paymentStatus: body.paymentStatus,
    shippingStatus: body.shippingStatus,
    discountAmount: body.discountAmount,
    shippingFee: body.shippingFee,
    notes: body.notes ?? undefined,
    recipientName: body.recipientName ?? undefined,
    recipientPhone: body.recipientPhone ?? undefined,
    recipientAddress: body.recipientAddress ?? undefined,
    expectedDeliveryAt: body.expectedDeliveryAt,
    items: body.items,
  });

  sendSuccess(res, data, { statusCode: 201 });
};

export const listExternalOrdersController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof listExternalOrdersQuerySchema>;

  const data = await listOrdersService({
    organizationId: req.organizationId!,
    userId: req.userId,
    page: query.page,
    limit: query.limit,
    status: query.status,
    paymentStatus: query.paymentStatus,
    shippingStatus: query.shippingStatus,
  });

  sendSuccess(res, data.data, { meta: data.pagination });
};

export const getExternalOrderController: RequestHandler = async (req, res) => {
  const { id } = req.params as z.infer<typeof getExternalOrderParamsSchema>;

  const data = await getOrderByIdService(req.organizationId!, req.userId, id);

  sendSuccess(res, data);
};

export const updateExternalOrderStatusController: RequestHandler = async (req, res) => {
  const { id } = req.params as z.infer<typeof getExternalOrderParamsSchema>;
  const body = req.body as z.infer<typeof updateExternalOrderStatusBodySchema>;

  const data = await updateOrderStatusService({
    organizationId: req.organizationId!,
    userId: req.userId,
    orderId: id,
    status: body.status,
    paymentStatus: body.paymentStatus,
    shippingStatus: body.shippingStatus,
    notes: body.notes ?? undefined,
  });

  sendSuccess(res, data);
};

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

export const createExternalCustomerController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof createExternalCustomerBodySchema>;

  const data = await createCustomerService({
    organizationId: req.organizationId!,
    userId: req.userId,
    name: body.name,
    customerCode: body.customerCode ?? undefined,
    customerType: body.customerType,
    phone: body.phone ?? undefined,
    email: body.email ?? undefined,
    address: body.address ?? undefined,
    notes: body.notes ?? undefined,
    companyName: body.companyName ?? undefined,
    taxCode: body.taxCode ?? undefined,
    contactPerson: body.contactPerson ?? undefined,
  });

  sendSuccess(res, data, { statusCode: 201 });
};

export const listExternalCustomersController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof listExternalCustomersQuerySchema>;

  const data = await listCustomersService({
    organizationId: req.organizationId!,
    userId: req.userId,
    page: query.page,
    limit: query.limit,
    search: query.search,
  });

  sendSuccess(res, data.data, { meta: data.pagination });
};

export const getExternalCustomerController: RequestHandler = async (req, res) => {
  const { id } = req.params as z.infer<typeof getExternalCustomerParamsSchema>;

  const data = await getCustomerByIdService(req.organizationId!, req.userId, id);

  sendSuccess(res, data);
};

// ---------------------------------------------------------------------------
// Stock
// ---------------------------------------------------------------------------

export const getExternalStockController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof getExternalStockQuerySchema>;

  const productIds = query.productIds
    ? query.productIds.split(",").map((id) => id.trim()).filter(Boolean)
    : undefined;

  const data = await getStockQuantitiesService(req.organizationId!, req.userId, productIds);

  sendSuccess(res, data);
};

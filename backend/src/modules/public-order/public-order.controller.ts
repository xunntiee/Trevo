import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import { cache } from "../../lib/cache";
import {
  buildPublicProductsCacheKey,
  catalogCacheTtls,
} from "../../lib/catalog-cache";
import {
  confirmPublicPaymentByTokenService,
  createPublicOrderService,
  getPublicOrderStatusService,
  initPublicPaymentService,
  listPublicProductsService,
} from "./public-order.service";
import {
  createPublicOrderBodySchema,
  mockPaymentCallbackBodySchema,
} from "./public-order.validation";

export const listPublicProductsController: RequestHandler = async (req, res) => {
  const cacheKey = buildPublicProductsCacheKey(req.params.orgSlug);
  const cached = await cache.getJson<Awaited<ReturnType<typeof listPublicProductsService>>>(cacheKey);

  if (cached) {
    sendSuccess(res, cached);
    return;
  }

  const data = await listPublicProductsService(req.params.orgSlug);
  await cache.setJson(cacheKey, data, catalogCacheTtls.publicProducts);
  sendSuccess(res, data);
};

export const createPublicOrderController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof createPublicOrderBodySchema>;

  const data = await createPublicOrderService({
    orgSlug: req.params.orgSlug,
    customerName: body.customerName,
    customerPhone: body.customerPhone,
    customerAddress: body.customerAddress,
    notes: body.notes ?? undefined,
    items: body.items,
  });

  sendSuccess(res, data, { statusCode: 201 });
};

export const getPublicOrderStatusController: RequestHandler = async (req, res) => {
  const data = await getPublicOrderStatusService(req.params.orgSlug, req.params.orderId);
  sendSuccess(res, data);
};

export const initPublicPaymentController: RequestHandler = async (req, res) => {
  const data = await initPublicPaymentService(req.params.orgSlug, req.params.orderId);
  sendSuccess(res, data);
};

export const mockPaymentCallbackController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof mockPaymentCallbackBodySchema>;

  const data = await confirmPublicPaymentByTokenService(
    body.paymentToken,
    body.status,
    body.providerTransactionId
  );
  sendSuccess(res, data);
};

import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import { cache } from "../../lib/cache";
import {
  buildPublicProductsCacheKey,
  catalogCacheTtls,
} from "../../lib/catalog-cache";
import { HttpError } from "../../lib/http-error";
import { confirmInternalOrderPaymentByTokenService } from "../order/order.service";
import {
  confirmPublicPaymentByTokenService,
  createPublicOrderService,
  getPublicOrderStatusService,
  handleVnpayIpnService,
  handleVnpayReturnService,
  initPublicPaymentService,
  listPublicProductsService,
} from "./public-order.service";
import {
  createPublicOrderBodySchema,
  demoPaymentCallbackBodySchema,
  initPublicPaymentBodySchema,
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

export const initPublicPaymentWithProviderController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof initPublicPaymentBodySchema>;
  const forwardedFor = req.headers["x-forwarded-for"];
  const clientIp =
    typeof forwardedFor === "string"
      ? forwardedFor
      : Array.isArray(forwardedFor)
        ? forwardedFor[0]
        : req.ip;
  const data = await initPublicPaymentService(
    req.params.orgSlug,
    req.params.orderId,
    body.provider,
    clientIp
  );
  sendSuccess(res, data);
};

export const demoPaymentCallbackController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof demoPaymentCallbackBodySchema>;

  let data;

  try {
    data = await confirmPublicPaymentByTokenService(
      body.paymentToken,
      body.status,
      body.providerTransactionId,
      body.provider,
      undefined,
    );
  } catch (error) {
    if (!(error instanceof HttpError) || error.statusCode !== 404) {
      throw error;
    }

    data = await confirmInternalOrderPaymentByTokenService(
      body.paymentToken,
      body.status,
      body.providerTransactionId,
      undefined,
    );
  }

  sendSuccess(res, data);
};

export const vnpayReturnController: RequestHandler = async (req, res) => {
  const redirectUrl = await handleVnpayReturnService(
    req.query as Record<string, string | string[] | undefined>
  );
  res.redirect(302, redirectUrl);
};

export const vnpayIpnController: RequestHandler = async (req, res) => {
  const data = await handleVnpayIpnService(
    req.query as Record<string, string | string[] | undefined>
  );
  res.status(200).json(data);
};

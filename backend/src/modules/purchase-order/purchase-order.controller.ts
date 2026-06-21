import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import {
  cancelPurchaseOrderService,
  createPurchaseOrderService,
  getPurchaseOrderByIdService,
  listPurchaseOrdersService,
  markPurchaseOrderOrderedService,
  receivePurchaseOrderService,
} from "./purchase-order.service";
import {
  createPurchaseOrderBodySchema,
  listPurchaseOrdersQuerySchema,
  receivePurchaseOrderBodySchema,
} from "./purchase-order.validation";

export const listPurchaseOrdersController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof listPurchaseOrdersQuerySchema>;
  const data = await listPurchaseOrdersService({
    organizationId: req.organizationId!,
    userId: req.userId,
    page: query.page,
    limit: query.limit,
    search: query.search,
    supplierId: query.supplierId,
    status: query.status,
  });
  sendSuccess(res, data.data, {
    meta: {
      pagination: data.pagination,
    },
  });
};

export const getPurchaseOrderByIdController: RequestHandler = async (req, res) => {
  const data = await getPurchaseOrderByIdService(
    req.organizationId!,
    req.userId,
    req.params.id
  );
  sendSuccess(res, data);
};

export const createPurchaseOrderController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof createPurchaseOrderBodySchema>;
  const data = await createPurchaseOrderService({
    organizationId: req.organizationId!,
    userId: req.userId,
    supplierId: body.supplierId,
    notes: body.notes ?? undefined,
    items: body.items,
  });
  sendSuccess(res, data, { statusCode: 201 });
};

export const markPurchaseOrderOrderedController: RequestHandler = async (req, res) => {
  const data = await markPurchaseOrderOrderedService(
    req.organizationId!,
    req.userId,
    req.params.id
  );
  sendSuccess(res, data);
};

export const receivePurchaseOrderController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof receivePurchaseOrderBodySchema>;
  const data = await receivePurchaseOrderService(
    req.organizationId!,
    req.userId,
    req.params.id,
    body.items
  );
  sendSuccess(res, data);
};

export const cancelPurchaseOrderController: RequestHandler = async (req, res) => {
  const data = await cancelPurchaseOrderService(
    req.organizationId!,
    req.userId,
    req.params.id
  );
  sendSuccess(res, data);
};

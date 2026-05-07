import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import { createOrderService } from "../order/order.service";
import { listProductsService } from "../product/product.service";
import {
  createExternalOrderBodySchema,
  listExternalProductsQuerySchema,
} from "./external.validation";

export const listExternalProductsController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof listExternalProductsQuerySchema>;

  const data = await listProductsService({
    organizationId: req.organizationId!,
    userId: req.userId,
    search: query.search,
    categoryId: query.categoryId,
    includeInactive: false,
  });

  sendSuccess(res, data);
};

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

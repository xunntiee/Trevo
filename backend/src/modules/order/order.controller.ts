import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import {
  createOrderService,
  getOrderByIdService,
  returnOrderService,
  listOrdersService,
  updateOrderStatusService,
} from "./order.service";
import { initOrderGatewayPaymentService } from "./order.payment.service";
import {
  createOrderBodySchema,
  listOrdersQuerySchema,
  returnOrderBodySchema,
  updateOrderStatusBodySchema,
} from "./order.validation";

export const listOrdersController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof listOrdersQuerySchema>;

  const result = await listOrdersService({
    organizationId: req.organizationId!,
    userId: req.userId,
    page: query.page,
    limit: query.limit,
    search: query.search,
    status: query.status,
    paymentStatus: query.paymentStatus,
    shippingStatus: query.shippingStatus,
    customerId: query.customerId,
    assignedMemberId: query.assignedMemberId,
    assignee: query.assignee,
  });
  sendSuccess(res, result.data, {
    meta: {
      pagination: result.pagination,
    },
  });
};

export const createOrderController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof createOrderBodySchema>;

  const result = await createOrderService({
    organizationId: req.organizationId!,
    userId: req.userId,
    customerId: body.customerId,
    assignedMemberId: body.assignedMemberId,
    paymentMethod: body.paymentMethod,
    paymentStatus: body.paymentStatus,
    shippingStatus: body.shippingStatus,
    promotionCode: body.promotionCode,
    discountAmount: body.discountAmount,
    shippingFee: body.shippingFee,
    notes: body.notes ?? undefined,
    recipientName: body.recipientName ?? undefined,
    recipientPhone: body.recipientPhone ?? undefined,
    recipientAddress: body.recipientAddress ?? undefined,
    expectedDeliveryAt: body.expectedDeliveryAt,
    items: body.items,
  });

  sendSuccess(res, result, { statusCode: 201 });
};

export const getOrderByIdController: RequestHandler = async (req, res) => {
  const data = await getOrderByIdService(
    req.organizationId!,
    req.userId,
    req.params.id
  );
  sendSuccess(res, data);
};

export const updateOrderStatusController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof updateOrderStatusBodySchema>;

  const result = await updateOrderStatusService({
    organizationId: req.organizationId!,
    userId: req.userId,
    orderId: req.params.id,
    status: body.status,
    paymentStatus: body.paymentStatus,
    shippingStatus: body.shippingStatus,
    notes: body.notes ?? undefined,
  });

  sendSuccess(res, result);
};

export const initOrderGatewayPaymentController: RequestHandler = async (req, res) => {
  const forwardedFor = req.headers["x-forwarded-for"];
  const clientIp = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor ?? req.ip;

  const result = await initOrderGatewayPaymentService({
    organizationId: req.organizationId!,
    userId: req.userId,
    orderId: req.params.id,
    clientIp,
  });

  sendSuccess(res, result);
};

export const returnOrderController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof returnOrderBodySchema>;

  const result = await returnOrderService({
    organizationId: req.organizationId!,
    userId: req.userId,
    orderId: req.params.id,
    reason: body.reason,
  });

  sendSuccess(res, result);
};

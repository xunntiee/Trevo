import type { RequestHandler } from "express";
import { HttpError } from "../../lib/http-error";
import {
  createOrderService,
  listOrdersService,
  updateOrderStatusService,
} from "./order.service";

type CreateOrderBody = {
  customerId?: unknown;
  paymentMethod?: unknown;
  paymentStatus?: unknown;
  shippingStatus?: unknown;
  discountAmount?: unknown;
  shippingFee?: unknown;
  notes?: unknown;
  items?: unknown;
};

type UpdateOrderStatusBody = {
  status?: unknown;
  paymentStatus?: unknown;
  shippingStatus?: unknown;
  notes?: unknown;
};

const allowedOrderStatus = new Set([
  "draft",
  "pending",
  "confirmed",
  "completed",
  "cancelled",
]);
const allowedPaymentStatus = new Set(["pending", "paid", "failed", "refunded"]);
const allowedShippingStatus = new Set([
  "pending",
  "shipping",
  "completed",
  "cancelled",
  "returned",
]);

export const listOrdersController: RequestHandler = async (req, res) => {
  const page =
    typeof req.query.page === "string" ? Number.parseInt(req.query.page, 10) : 1;
  const limit =
    typeof req.query.limit === "string" ? Number.parseInt(req.query.limit, 10) : 20;

  const result = await listOrdersService({
    organizationId: req.organizationId!,
    userId: req.userId,
    page,
    limit,
  });
  res.json(result);
};

export const createOrderController: RequestHandler = async (req, res) => {
  const body = req.body as CreateOrderBody;

  if (!Array.isArray(body.items) || body.items.length === 0) {
    throw new HttpError(400, "items must be a non-empty array");
  }

  const items = body.items.map((item, index) => {
    if (typeof item !== "object" || item === null) {
      throw new HttpError(400, `items[${index}] must be an object`);
    }

    const value = item as { productId?: unknown; quantity?: unknown; unitPrice?: unknown };

    if (!value.productId || typeof value.productId !== "string") {
      throw new HttpError(400, `items[${index}].productId is required`);
    }

    if (typeof value.quantity !== "number" || !Number.isInteger(value.quantity)) {
      throw new HttpError(400, `items[${index}].quantity must be an integer`);
    }

    if (value.quantity <= 0) {
      throw new HttpError(400, `items[${index}].quantity must be > 0`);
    }

    if (
      value.unitPrice !== undefined &&
      (typeof value.unitPrice !== "number" || value.unitPrice < 0)
    ) {
      throw new HttpError(400, `items[${index}].unitPrice must be a number >= 0`);
    }

    return {
      productId: value.productId,
      quantity: value.quantity,
      unitPrice: value.unitPrice,
    };
  });

  if (body.customerId !== undefined && typeof body.customerId !== "string") {
    throw new HttpError(400, "customerId must be a string");
  }

  if (body.paymentMethod !== undefined && typeof body.paymentMethod !== "string") {
    throw new HttpError(400, "paymentMethod must be a string");
  }

  if (body.paymentStatus !== undefined && typeof body.paymentStatus !== "string") {
    throw new HttpError(400, "paymentStatus must be a string");
  }
  if (
    body.paymentStatus !== undefined &&
    typeof body.paymentStatus === "string" &&
    !allowedPaymentStatus.has(body.paymentStatus)
  ) {
    throw new HttpError(400, "paymentStatus is invalid");
  }

  if (body.shippingStatus !== undefined && typeof body.shippingStatus !== "string") {
    throw new HttpError(400, "shippingStatus must be a string");
  }
  if (
    body.shippingStatus !== undefined &&
    typeof body.shippingStatus === "string" &&
    !allowedShippingStatus.has(body.shippingStatus)
  ) {
    throw new HttpError(400, "shippingStatus is invalid");
  }

  if (
    body.discountAmount !== undefined &&
    (typeof body.discountAmount !== "number" || body.discountAmount < 0)
  ) {
    throw new HttpError(400, "discountAmount must be a number >= 0");
  }

  if (
    body.shippingFee !== undefined &&
    (typeof body.shippingFee !== "number" || body.shippingFee < 0)
  ) {
    throw new HttpError(400, "shippingFee must be a number >= 0");
  }

  if (body.notes !== undefined && body.notes !== null && typeof body.notes !== "string") {
    throw new HttpError(400, "notes must be a string");
  }

  const result = await createOrderService({
    organizationId: req.organizationId!,
    userId: req.userId,
    customerId: body.customerId,
    paymentMethod: body.paymentMethod,
    paymentStatus: body.paymentStatus as "pending" | "paid" | "failed" | "refunded",
    shippingStatus: body.shippingStatus as
      | "pending"
      | "shipping"
      | "completed"
      | "cancelled"
      | "returned",
    discountAmount: body.discountAmount as number | undefined,
    shippingFee: body.shippingFee as number | undefined,
    notes: body.notes as string | undefined,
    items,
  });

  res.status(201).json(result);
};

export const updateOrderStatusController: RequestHandler = async (req, res) => {
  const body = req.body as UpdateOrderStatusBody;
  if (body.status !== undefined && typeof body.status !== "string") {
    throw new HttpError(400, "status must be a string");
  }
  if (
    body.status !== undefined &&
    typeof body.status === "string" &&
    !allowedOrderStatus.has(body.status)
  ) {
    throw new HttpError(400, "status is invalid");
  }
  if (body.paymentStatus !== undefined && typeof body.paymentStatus !== "string") {
    throw new HttpError(400, "paymentStatus must be a string");
  }
  if (
    body.paymentStatus !== undefined &&
    typeof body.paymentStatus === "string" &&
    !allowedPaymentStatus.has(body.paymentStatus)
  ) {
    throw new HttpError(400, "paymentStatus is invalid");
  }
  if (body.shippingStatus !== undefined && typeof body.shippingStatus !== "string") {
    throw new HttpError(400, "shippingStatus must be a string");
  }
  if (
    body.shippingStatus !== undefined &&
    typeof body.shippingStatus === "string" &&
    !allowedShippingStatus.has(body.shippingStatus)
  ) {
    throw new HttpError(400, "shippingStatus is invalid");
  }
  if (body.notes !== undefined && body.notes !== null && typeof body.notes !== "string") {
    throw new HttpError(400, "notes must be a string or null");
  }

  const result = await updateOrderStatusService({
    organizationId: req.organizationId!,
    userId: req.userId,
    orderId: req.params.id,
    status: body.status as "draft" | "pending" | "confirmed" | "completed" | "cancelled",
    paymentStatus: body.paymentStatus as "pending" | "paid" | "failed" | "refunded",
    shippingStatus: body.shippingStatus as
      | "pending"
      | "shipping"
      | "completed"
      | "cancelled"
      | "returned",
    notes: body.notes as string | undefined,
  });

  res.json(result);
};

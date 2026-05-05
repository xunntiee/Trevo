import type { RequestHandler } from "express";
import { HttpError } from "../../lib/http-error";
import {
  confirmPublicPaymentByTokenService,
  createPublicOrderService,
  getPublicOrderStatusService,
  initPublicPaymentService,
  listPublicProductsService,
} from "./public-order.service";

type CreatePublicOrderBody = {
  customerName?: unknown;
  customerPhone?: unknown;
  customerAddress?: unknown;
  notes?: unknown;
  items?: unknown;
};

type MockPaymentCallbackBody = {
  paymentToken?: unknown;
  status?: unknown;
};

export const listPublicProductsController: RequestHandler = async (req, res) => {
  const data = await listPublicProductsService(req.params.orgSlug);
  res.json({ data });
};

export const createPublicOrderController: RequestHandler = async (req, res) => {
  const body = req.body as CreatePublicOrderBody;

  if (typeof body.customerName !== "string" || body.customerName.trim().length < 2) {
    throw new HttpError(400, "customerName must be at least 2 characters");
  }

  if (typeof body.customerPhone !== "string" || body.customerPhone.trim().length < 5) {
    throw new HttpError(400, "customerPhone must be at least 5 characters");
  }

  if (typeof body.customerAddress !== "string" || body.customerAddress.trim().length < 5) {
    throw new HttpError(400, "customerAddress must be at least 5 characters");
  }

  if (body.notes !== undefined && body.notes !== null && typeof body.notes !== "string") {
    throw new HttpError(400, "notes must be a string");
  }
  const normalizedNotes = typeof body.notes === "string" ? body.notes.trim() : undefined;

  if (!Array.isArray(body.items) || body.items.length === 0) {
    throw new HttpError(400, "items must be a non-empty array");
  }

  const items = body.items.map((item, index) => {
    if (typeof item !== "object" || item === null) {
      throw new HttpError(400, `items[${index}] must be an object`);
    }

    const value = item as { productId?: unknown; quantity?: unknown };
    if (!value.productId || typeof value.productId !== "string") {
      throw new HttpError(400, `items[${index}].productId is required`);
    }

    if (typeof value.quantity !== "number" || !Number.isInteger(value.quantity)) {
      throw new HttpError(400, `items[${index}].quantity must be an integer`);
    }

    return {
      productId: value.productId,
      quantity: value.quantity,
    };
  });

  const data = await createPublicOrderService({
    orgSlug: req.params.orgSlug,
    customerName: body.customerName.trim(),
    customerPhone: body.customerPhone.trim(),
    customerAddress: body.customerAddress.trim(),
    notes: normalizedNotes || undefined,
    items,
  });

  res.status(201).json({ data });
};

export const getPublicOrderStatusController: RequestHandler = async (req, res) => {
  const data = await getPublicOrderStatusService(req.params.orgSlug, req.params.orderId);
  res.json({ data });
};

export const initPublicPaymentController: RequestHandler = async (req, res) => {
  const data = await initPublicPaymentService(req.params.orgSlug, req.params.orderId);
  res.json({ data });
};

export const mockPaymentCallbackController: RequestHandler = async (req, res) => {
  const body = req.body as MockPaymentCallbackBody;
  if (typeof body.paymentToken !== "string" || body.paymentToken.trim().length < 10) {
    throw new HttpError(400, "paymentToken is required");
  }
  if (body.status !== "paid" && body.status !== "failed") {
    throw new HttpError(400, "status must be 'paid' or 'failed'");
  }

  const data = await confirmPublicPaymentByTokenService(
    body.paymentToken.trim(),
    body.status
  );
  res.json({ data });
};

import type { RequestHandler } from "express";
import { HttpError } from "../../lib/http-error";
import {
  createStockTransactionService,
  getStockQuantitiesService,
  listStockTransactionsService,
} from "./stock.service";

type StockTransactionPayload = {
  productId?: unknown;
  type?: unknown;
  quantity?: unknown;
  referenceType?: unknown;
  referenceId?: unknown;
  notes?: unknown;
};

function parsePositiveInteger(value: unknown, fieldName: string) {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new HttpError(400, `${fieldName} must be an integer`);
  }
  return value;
}

export const getStockQuantitiesController: RequestHandler = async (req, res) => {
  const rawProductIds = req.query.productIds;
  let productIds: string[] | undefined;

  if (typeof rawProductIds === "string") {
    productIds = rawProductIds
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  const result = await getStockQuantitiesService(
    req.organizationId!,
    req.userId,
    productIds
  );
  res.json(result);
};

export const createStockTransactionController: RequestHandler = async (
  req,
  res
) => {
  const body = req.body as StockTransactionPayload;

  if (!body.productId || typeof body.productId !== "string") {
    throw new HttpError(400, "productId is required");
  }

  if (!body.type || typeof body.type !== "string") {
    throw new HttpError(400, "type is required");
  }

  if (!["in", "out", "adjustment"].includes(body.type)) {
    throw new HttpError(400, "type must be one of: in, out, adjustment");
  }

  const quantity = parsePositiveInteger(body.quantity, "quantity");

  if (body.referenceType !== undefined && typeof body.referenceType !== "string") {
    throw new HttpError(400, "referenceType must be a string");
  }

  if (
    body.referenceId !== undefined &&
    body.referenceId !== null &&
    typeof body.referenceId !== "string"
  ) {
    throw new HttpError(400, "referenceId must be a string or null");
  }

  if (body.notes !== undefined && body.notes !== null && typeof body.notes !== "string") {
    throw new HttpError(400, "notes must be a string or null");
  }

  const result = await createStockTransactionService({
    organizationId: req.organizationId!,
    userId: req.userId,
    productId: body.productId,
    type: body.type as "in" | "out" | "adjustment",
    quantity,
    referenceType: body.referenceType,
    referenceId: body.referenceId ?? undefined,
    notes: body.notes ?? undefined,
  });

  res.status(201).json(result);
};

export const listStockTransactionsController: RequestHandler = async (req, res) => {
  const page =
    typeof req.query.page === "string" ? Number.parseInt(req.query.page, 10) : 1;
  const limit =
    typeof req.query.limit === "string" ? Number.parseInt(req.query.limit, 10) : 20;
  const productId =
    typeof req.query.productId === "string" ? req.query.productId : undefined;

  const result = await listStockTransactionsService({
    organizationId: req.organizationId!,
    userId: req.userId,
    page,
    limit,
    productId,
  });

  res.json(result);
};

import type { RequestHandler } from "express";
import { HttpError } from "../../lib/http-error";
import {
  createProductService,
  deleteProductService,
  getProductByIdService,
  listProductsService,
  updateProductService,
} from "./product.service";

type ProductPayload = {
  categoryId?: unknown;
  name?: unknown;
  sku?: unknown;
  barcode?: unknown;
  salePrice?: unknown;
  costPrice?: unknown;
  unit?: unknown;
  isActive?: unknown;
};

function toOptionalText(value: unknown, fieldName: string) {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new HttpError(400, `${fieldName} must be a string`);
  }

  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function toRequiredText(value: unknown, fieldName: string) {
  if (typeof value !== "string" || value.trim().length < 2) {
    throw new HttpError(400, `${fieldName} must be at least 2 characters`);
  }

  return value.trim();
}

function toNumber(value: unknown, fieldName: string) {
  if (typeof value !== "number" || Number.isNaN(value) || value < 0) {
    throw new HttpError(400, `${fieldName} must be a number >= 0`);
  }

  return value;
}

export const listProductsController: RequestHandler = async (req, res) => {
  const search =
    typeof req.query.search === "string" ? req.query.search.trim() : undefined;
  const categoryId =
    typeof req.query.categoryId === "string" ? req.query.categoryId : undefined;
  const includeInactive =
    req.query.includeInactive === "true" || req.query.includeInactive === "1";

  const data = await listProductsService({
    organizationId: req.organizationId!,
    userId: req.userId,
    search,
    categoryId,
    includeInactive,
  });
  res.json({ data });
};

export const getProductByIdController: RequestHandler = async (req, res) => {
  const data = await getProductByIdService(
    req.organizationId!,
    req.userId,
    req.params.id
  );
  res.json({ data });
};

export const createProductController: RequestHandler = async (req, res) => {
  const body = req.body as ProductPayload;
  const data = await createProductService({
    organizationId: req.organizationId!,
    userId: req.userId,
    categoryId: (toOptionalText(body.categoryId, "categoryId") || undefined) ?? undefined,
    name: toRequiredText(body.name, "name"),
    sku: (toOptionalText(body.sku, "sku") || undefined) ?? undefined,
    barcode: (toOptionalText(body.barcode, "barcode") || undefined) ?? undefined,
    salePrice: toNumber(body.salePrice, "salePrice"),
    costPrice: toNumber(body.costPrice, "costPrice"),
    unit: (toOptionalText(body.unit, "unit") || undefined) ?? undefined,
    isActive: typeof body.isActive === "boolean" ? body.isActive : undefined,
  });
  res.status(201).json({ data });
};

export const updateProductController: RequestHandler = async (req, res) => {
  const body = req.body as ProductPayload;

  const updates: {
    categoryId?: string | null;
    name?: string;
    sku?: string | null;
    barcode?: string | null;
    salePrice?: number;
    costPrice?: number;
    unit?: string | null;
    isActive?: boolean;
  } = {};

  if (body.categoryId !== undefined) {
    updates.categoryId = toOptionalText(body.categoryId, "categoryId");
  }

  if (body.name !== undefined) {
    updates.name = toRequiredText(body.name, "name");
  }

  if (body.sku !== undefined) {
    updates.sku = toOptionalText(body.sku, "sku");
  }

  if (body.barcode !== undefined) {
    updates.barcode = toOptionalText(body.barcode, "barcode");
  }

  if (body.salePrice !== undefined) {
    updates.salePrice = toNumber(body.salePrice, "salePrice");
  }

  if (body.costPrice !== undefined) {
    updates.costPrice = toNumber(body.costPrice, "costPrice");
  }

  if (body.unit !== undefined) {
    updates.unit = toOptionalText(body.unit, "unit");
  }

  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") {
      throw new HttpError(400, "isActive must be boolean");
    }
    updates.isActive = body.isActive;
  }

  const data = await updateProductService({
    organizationId: req.organizationId!,
    userId: req.userId,
    id: req.params.id,
    ...updates,
  });

  res.json({ data });
};

export const deleteProductController: RequestHandler = async (req, res) => {
  const data = await deleteProductService(req.organizationId!, req.userId, req.params.id);
  res.json(data);
};

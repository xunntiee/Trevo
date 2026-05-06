import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import {
  createProductService,
  deleteProductService,
  getProductByIdService,
  listProductsService,
  updateProductService,
} from "./product.service";
import {
  createProductBodySchema,
  listProductsQuerySchema,
  updateProductBodySchema,
} from "./product.validation";

export const listProductsController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof listProductsQuerySchema>;

  const data = await listProductsService({
    organizationId: req.organizationId!,
    userId: req.userId,
    search: query.search,
    categoryId: query.categoryId,
    includeInactive: query.includeInactive === "true" || query.includeInactive === "1",
  });
  sendSuccess(res, data);
};

export const getProductByIdController: RequestHandler = async (req, res) => {
  const data = await getProductByIdService(
    req.organizationId!,
    req.userId,
    req.params.id
  );
  sendSuccess(res, data);
};

export const createProductController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof createProductBodySchema>;
  const data = await createProductService({
    organizationId: req.organizationId!,
    userId: req.userId,
    categoryId: body.categoryId ?? undefined,
    name: body.name,
    sku: body.sku ?? undefined,
    barcode: body.barcode ?? undefined,
    salePrice: body.salePrice,
    costPrice: body.costPrice,
    unit: body.unit ?? undefined,
    isActive: body.isActive,
  });
  sendSuccess(res, data, { statusCode: 201 });
};

export const updateProductController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof updateProductBodySchema>;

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
    updates.categoryId = body.categoryId;
  }

  if (body.name !== undefined) {
    updates.name = body.name;
  }

  if (body.sku !== undefined) {
    updates.sku = body.sku;
  }

  if (body.barcode !== undefined) {
    updates.barcode = body.barcode;
  }

  if (body.salePrice !== undefined) {
    updates.salePrice = body.salePrice;
  }

  if (body.costPrice !== undefined) {
    updates.costPrice = body.costPrice;
  }

  if (body.unit !== undefined) {
    updates.unit = body.unit;
  }

  if (body.isActive !== undefined) {
    updates.isActive = body.isActive;
  }

  const data = await updateProductService({
    organizationId: req.organizationId!,
    userId: req.userId,
    id: req.params.id,
    ...updates,
  });

  sendSuccess(res, data);
};

export const deleteProductController: RequestHandler = async (req, res) => {
  const data = await deleteProductService(req.organizationId!, req.userId, req.params.id);
  sendSuccess(res, data);
};

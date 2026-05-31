import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import { invalidateStockCatalogCaches } from "../../lib/catalog-cache";
import {
  createStockTransactionService,
  getStockQuantitiesService,
  listStockTransactionsService,
} from "./stock.service";
import {
  createStockTransactionBodySchema,
  listStockTransactionsQuerySchema,
  stockQuantitiesQuerySchema,
} from "./stock.validation";

export const getStockQuantitiesController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof stockQuantitiesQuerySchema>;
  const rawProductIds = query.productIds;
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
  sendSuccess(res, result);
};

export const createStockTransactionController: RequestHandler = async (
  req,
  res
) => {
  const body = req.body as z.infer<typeof createStockTransactionBodySchema>;

  const result = await createStockTransactionService({
    organizationId: req.organizationId!,
    userId: req.userId,
    productId: body.productId,
    supplierId: body.supplierId ?? undefined,
    type: body.type,
    quantity: body.quantity,
    referenceType: body.referenceType,
    referenceId: body.referenceId ?? undefined,
    notes: body.notes ?? undefined,
  });

  void invalidateStockCatalogCaches(req.organizationId!);
  sendSuccess(res, result, { statusCode: 201 });
};

export const listStockTransactionsController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof listStockTransactionsQuerySchema>;

  const result = await listStockTransactionsService({
    organizationId: req.organizationId!,
    userId: req.userId,
    page: query.page,
    limit: query.limit,
    productId: query.productId,
    supplierId: query.supplierId,
  });

  sendSuccess(res, result.data, {
    meta: {
      pagination: result.pagination,
    },
  });
};

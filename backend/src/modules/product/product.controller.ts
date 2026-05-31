import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import { invalidateProductCatalogCaches } from "../../lib/catalog-cache";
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
    page: query.page,
    limit: query.limit,
  });
  sendSuccess(res, data.data, {
    meta: {
      pagination: data.pagination,
    },
  });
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
    shortDescription: body.shortDescription ?? undefined,
    description: body.description ?? undefined,
    internalNote: body.internalNote ?? undefined,
    brand: body.brand ?? undefined,
    supplierRef: body.supplierRef ?? undefined,
    salePrice: body.salePrice,
    listPrice: body.listPrice ?? undefined,
    currentSellingPrice: body.currentSellingPrice ?? undefined,
    compareAtPrice: body.compareAtPrice ?? undefined,
    promoPrice: body.promoPrice ?? undefined,
    promoStartAt: body.promoStartAt ?? undefined,
    promoEndAt: body.promoEndAt ?? undefined,
    costPrice: body.costPrice,
    unit: body.unit ?? undefined,
    imageUrl: body.imageUrl ?? undefined,
    minOrderQty: body.minOrderQty ?? undefined,
    maxOrderQty: body.maxOrderQty ?? undefined,
    orderQtyStep: body.orderQtyStep ?? undefined,
    packSize: body.packSize ?? undefined,
    caseSize: body.caseSize ?? undefined,
    reorderPoint: body.reorderPoint ?? undefined,
    lowStockThreshold: body.lowStockThreshold ?? undefined,
    safetyStock: body.safetyStock ?? undefined,
    taxCode: body.taxCode ?? undefined,
    isPublic: body.isPublic,
    isFeatured: body.isFeatured,
    isActive: body.isActive,
  });
  void invalidateProductCatalogCaches(req.organizationId!);
  sendSuccess(res, data, { statusCode: 201 });
};

export const updateProductController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof updateProductBodySchema>;

  const updates: {
    categoryId?: string | null;
    name?: string;
    sku?: string | null;
    barcode?: string | null;
    shortDescription?: string | null;
    description?: string | null;
    internalNote?: string | null;
    brand?: string | null;
    supplierRef?: string | null;
    salePrice?: number;
    listPrice?: number | null;
    currentSellingPrice?: number | null;
    compareAtPrice?: number | null;
    promoPrice?: number | null;
    promoStartAt?: string | null;
    promoEndAt?: string | null;
    costPrice?: number;
    unit?: string | null;
    imageUrl?: string | null;
    minOrderQty?: number | null;
    maxOrderQty?: number | null;
    orderQtyStep?: number | null;
    packSize?: number | null;
    caseSize?: number | null;
    reorderPoint?: number | null;
    lowStockThreshold?: number | null;
    safetyStock?: number | null;
    taxCode?: string | null;
    isPublic?: boolean;
    isFeatured?: boolean;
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

  if (body.shortDescription !== undefined) {
    updates.shortDescription = body.shortDescription;
  }

  if (body.description !== undefined) {
    updates.description = body.description;
  }

  if (body.internalNote !== undefined) {
    updates.internalNote = body.internalNote;
  }

  if (body.brand !== undefined) {
    updates.brand = body.brand;
  }

  if (body.supplierRef !== undefined) {
    updates.supplierRef = body.supplierRef;
  }

  if (body.salePrice !== undefined) {
    updates.salePrice = body.salePrice;
  }

  if (body.listPrice !== undefined) {
    updates.listPrice = body.listPrice;
  }

  if (body.currentSellingPrice !== undefined) {
    updates.currentSellingPrice = body.currentSellingPrice;
  }

  if (body.compareAtPrice !== undefined) {
    updates.compareAtPrice = body.compareAtPrice;
  }

  if (body.promoPrice !== undefined) {
    updates.promoPrice = body.promoPrice;
  }

  if (body.promoStartAt !== undefined) {
    updates.promoStartAt = body.promoStartAt;
  }

  if (body.promoEndAt !== undefined) {
    updates.promoEndAt = body.promoEndAt;
  }

  if (body.costPrice !== undefined) {
    updates.costPrice = body.costPrice;
  }

  if (body.unit !== undefined) {
    updates.unit = body.unit;
  }

  if (body.imageUrl !== undefined) {
    updates.imageUrl = body.imageUrl;
  }

  if (body.minOrderQty !== undefined) {
    updates.minOrderQty = body.minOrderQty;
  }

  if (body.maxOrderQty !== undefined) {
    updates.maxOrderQty = body.maxOrderQty;
  }

  if (body.orderQtyStep !== undefined) {
    updates.orderQtyStep = body.orderQtyStep;
  }

  if (body.packSize !== undefined) {
    updates.packSize = body.packSize;
  }

  if (body.caseSize !== undefined) {
    updates.caseSize = body.caseSize;
  }

  if (body.reorderPoint !== undefined) {
    updates.reorderPoint = body.reorderPoint;
  }

  if (body.lowStockThreshold !== undefined) {
    updates.lowStockThreshold = body.lowStockThreshold;
  }

  if (body.safetyStock !== undefined) {
    updates.safetyStock = body.safetyStock;
  }

  if (body.taxCode !== undefined) {
    updates.taxCode = body.taxCode;
  }

  if (body.isPublic !== undefined) {
    updates.isPublic = body.isPublic;
  }

  if (body.isFeatured !== undefined) {
    updates.isFeatured = body.isFeatured;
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

  void invalidateProductCatalogCaches(req.organizationId!);
  sendSuccess(res, data);
};

export const deleteProductController: RequestHandler = async (req, res) => {
  const data = await deleteProductService(req.organizationId!, req.userId, req.params.id);
  void invalidateProductCatalogCaches(req.organizationId!);
  sendSuccess(res, data);
};

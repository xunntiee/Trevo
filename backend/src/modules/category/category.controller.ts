import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import { invalidateCategoryCatalogCaches } from "../../lib/catalog-cache";
import {
  createCategoryService,
  deleteCategoryService,
  getCategoryByIdService,
  listCategoriesService,
  updateCategoryService,
} from "./category.service";
import {
  createCategoryBodySchema,
  updateCategoryBodySchema,
} from "./category.validation";

export const listCategoriesController: RequestHandler = async (req, res) => {
  const data = await listCategoriesService(req.organizationId!, req.userId);
  sendSuccess(res, data);
};

export const getCategoryByIdController: RequestHandler = async (req, res) => {
  const data = await getCategoryByIdService(
    req.organizationId!,
    req.userId,
    req.params.id
  );
  sendSuccess(res, data);
};

export const createCategoryController: RequestHandler = async (req, res) => {
  const parsed = req.body as z.infer<typeof createCategoryBodySchema>;
  const data = await createCategoryService({
    organizationId: req.organizationId!,
    userId: req.userId,
    name: parsed.name,
    description: parsed.description ?? undefined,
    parentCategoryId: parsed.parentCategoryId ?? undefined,
  });
  void invalidateCategoryCatalogCaches(req.organizationId!);
  sendSuccess(res, data, { statusCode: 201 });
};

export const updateCategoryController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof updateCategoryBodySchema>;
  const updates: {
    name?: string;
    description?: string | null;
    parentCategoryId?: string | null;
  } = {};

  if (body.name !== undefined) {
    updates.name = body.name;
  }

  if (body.description !== undefined) {
    updates.description = body.description;
  }

  if (body.parentCategoryId !== undefined) {
    updates.parentCategoryId = body.parentCategoryId;
  }

  const data = await updateCategoryService({
    organizationId: req.organizationId!,
    userId: req.userId,
    id: req.params.id,
    ...updates,
  });

  void invalidateCategoryCatalogCaches(req.organizationId!);
  sendSuccess(res, data);
};

export const deleteCategoryController: RequestHandler = async (req, res) => {
  const data = await deleteCategoryService(req.organizationId!, req.userId, req.params.id);
  void invalidateCategoryCatalogCaches(req.organizationId!);
  sendSuccess(res, data);
};

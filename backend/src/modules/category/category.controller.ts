import type { RequestHandler } from "express";
import { HttpError } from "../../lib/http-error";
import {
  createCategoryService,
  deleteCategoryService,
  getCategoryByIdService,
  listCategoriesService,
  updateCategoryService,
} from "./category.service";

type CategoryPayload = {
  name?: unknown;
  description?: unknown;
  parentCategoryId?: unknown;
};

function parseCategoryPayload(payload: CategoryPayload) {
  if (!payload.name || typeof payload.name !== "string" || payload.name.trim().length < 2) {
    throw new HttpError(400, "Category name must be at least 2 characters");
  }

  if (payload.description !== undefined && typeof payload.description !== "string") {
    throw new HttpError(400, "Category description must be a string");
  }

  if (
    payload.parentCategoryId !== undefined &&
    payload.parentCategoryId !== null &&
    typeof payload.parentCategoryId !== "string"
  ) {
    throw new HttpError(400, "parentCategoryId must be a string or null");
  }

  return {
    name: payload.name.trim(),
    description: payload.description?.trim() || undefined,
    parentCategoryId: payload.parentCategoryId as string | undefined,
  };
}

export const listCategoriesController: RequestHandler = async (req, res) => {
  const data = await listCategoriesService(req.organizationId!, req.userId);
  res.json({ data });
};

export const getCategoryByIdController: RequestHandler = async (req, res) => {
  const data = await getCategoryByIdService(
    req.organizationId!,
    req.userId,
    req.params.id
  );
  res.json({ data });
};

export const createCategoryController: RequestHandler = async (req, res) => {
  const parsed = parseCategoryPayload(req.body as CategoryPayload);
  const data = await createCategoryService({
    organizationId: req.organizationId!,
    userId: req.userId,
    ...parsed,
  });
  res.status(201).json({ data });
};

export const updateCategoryController: RequestHandler = async (req, res) => {
  const body = req.body as CategoryPayload;
  const updates: {
    name?: string;
    description?: string | null;
    parentCategoryId?: string | null;
  } = {};

  if (body.name !== undefined) {
    if (typeof body.name !== "string" || body.name.trim().length < 2) {
      throw new HttpError(400, "Category name must be at least 2 characters");
    }
    updates.name = body.name.trim();
  }

  if (body.description !== undefined) {
    if (body.description !== null && typeof body.description !== "string") {
      throw new HttpError(400, "Category description must be string or null");
    }
    updates.description = body.description?.trim() || null;
  }

  if (body.parentCategoryId !== undefined) {
    if (body.parentCategoryId !== null && typeof body.parentCategoryId !== "string") {
      throw new HttpError(400, "parentCategoryId must be string or null");
    }
    updates.parentCategoryId = body.parentCategoryId;
  }

  const data = await updateCategoryService({
    organizationId: req.organizationId!,
    userId: req.userId,
    id: req.params.id,
    ...updates,
  });

  res.json({ data });
};

export const deleteCategoryController: RequestHandler = async (req, res) => {
  const data = await deleteCategoryService(req.organizationId!, req.userId, req.params.id);
  res.json(data);
};

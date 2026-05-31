import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import {
  createPromotionService,
  deletePromotionService,
  getPromotionByIdService,
  listPromotionsService,
  updatePromotionService,
} from "./promotion.service";
import {
  createPromotionBodySchema,
  listPromotionsQuerySchema,
  updatePromotionBodySchema,
} from "./promotion.validation";

export const listPromotionsController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof listPromotionsQuerySchema>;
  const data = await listPromotionsService({
    organizationId: req.organizationId!,
    userId: req.userId,
    search: query.search,
    active: query.active,
  });
  sendSuccess(res, data);
};

export const getPromotionByIdController: RequestHandler = async (req, res) => {
  const data = await getPromotionByIdService(
    req.organizationId!,
    req.userId,
    req.params.id
  );
  sendSuccess(res, data);
};

export const createPromotionController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof createPromotionBodySchema>;
  const data = await createPromotionService({
    organizationId: req.organizationId!,
    userId: req.userId,
    code: body.code,
    name: body.name,
    description: body.description ?? undefined,
    discountType: body.discountType,
    discountValue: body.discountValue,
    minOrderSubtotal: body.minOrderSubtotal,
    maxDiscountAmount: body.maxDiscountAmount ?? undefined,
    startsAt: body.startsAt ?? undefined,
    endsAt: body.endsAt ?? undefined,
    usageLimit: body.usageLimit ?? undefined,
    isActive: body.isActive,
  });
  sendSuccess(res, data, { statusCode: 201 });
};

export const updatePromotionController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof updatePromotionBodySchema>;
  const data = await updatePromotionService({
    organizationId: req.organizationId!,
    userId: req.userId,
    id: req.params.id,
    code: body.code,
    name: body.name,
    description: body.description,
    discountType: body.discountType,
    discountValue: body.discountValue,
    minOrderSubtotal: body.minOrderSubtotal,
    maxDiscountAmount: body.maxDiscountAmount,
    startsAt: body.startsAt,
    endsAt: body.endsAt,
    usageLimit: body.usageLimit,
    isActive: body.isActive,
  });
  sendSuccess(res, data);
};

export const deletePromotionController: RequestHandler = async (req, res) => {
  const data = await deletePromotionService(req.organizationId!, req.userId, req.params.id);
  sendSuccess(res, data);
};

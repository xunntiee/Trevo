import { z } from "zod";
import { normalizePromotionCode } from "./promotion-engine";

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()
  .optional();

const optionalDateTime = z
  .string()
  .datetime()
  .nullable()
  .optional();

const discountTypeSchema = z.enum(["percentage", "fixed"]);

export const promotionIdParamsSchema = z.object({
  id: z.string().trim().min(1),
});

export const listPromotionsQuerySchema = z.object({
  search: z.string().trim().optional(),
  active: z.enum(["all", "active", "inactive"]).optional(),
});

export const createPromotionBodySchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .transform(normalizePromotionCode),
    name: z.string().trim().min(2),
    description: optionalText,
    discountType: discountTypeSchema,
    discountValue: z.number().int().positive(),
    minOrderSubtotal: z.number().int().min(0).optional(),
    maxDiscountAmount: z.number().int().positive().nullable().optional(),
    startsAt: optionalDateTime,
    endsAt: optionalDateTime,
    usageLimit: z.number().int().positive().nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    if (
      value.discountType === "percentage" &&
      (value.discountValue <= 0 || value.discountValue > 100)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["discountValue"],
        message: "Khuyến mãi phần trăm phải nằm trong khoảng 0 đến 100.",
      });
    }

    if (value.startsAt && value.endsAt && new Date(value.startsAt) > new Date(value.endsAt)) {
      ctx.addIssue({
        code: "custom",
        path: ["startsAt"],
        message: "Thời gian bắt đầu phải sớm hơn hoặc bằng thời gian kết thúc.",
      });
    }
  });

export const updatePromotionBodySchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .transform(normalizePromotionCode)
      .optional(),
    name: z.string().trim().min(2).optional(),
    description: optionalText,
    discountType: discountTypeSchema.optional(),
    discountValue: z.number().int().positive().optional(),
    minOrderSubtotal: z.number().int().min(0).optional(),
    maxDiscountAmount: z.number().int().positive().nullable().optional(),
    startsAt: optionalDateTime,
    endsAt: optionalDateTime,
    usageLimit: z.number().int().positive().nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  })
  .superRefine((value, ctx) => {
    if (
      value.discountType === "percentage" &&
      value.discountValue !== undefined &&
      (value.discountValue <= 0 || value.discountValue > 100)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["discountValue"],
        message: "Khuyến mãi phần trăm phải nằm trong khoảng 0 đến 100.",
      });
    }

    if (value.startsAt && value.endsAt && new Date(value.startsAt) > new Date(value.endsAt)) {
      ctx.addIssue({
        code: "custom",
        path: ["startsAt"],
        message: "Thời gian bắt đầu phải sớm hơn hoặc bằng thời gian kết thúc.",
      });
    }
  });

import { z } from "zod";
import { optionalVnPhoneSchema } from "../../lib/validators";
import { normalizePromotionCode } from "../promotion/promotion-engine";

const orderStatusSchema = z.enum([
  "draft",
  "pending",
  "confirmed",
  "completed",
  "cancelled",
]);
const paymentStatusSchema = z.enum(["pending", "paid", "failed", "refunded"]);
const shippingStatusSchema = z.enum([
  "pending",
  "shipping",
  "completed",
  "cancelled",
  "returned",
]);

const orderItemSchema = z.object({
  productId: z.string().trim().min(1),
  quantity: z.number().int().positive(),
  unitPrice: z.number().int().min(0).optional(),
});

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()
  .optional();

export const orderIdParamsSchema = z.object({
  id: z.string().trim().min(1),
});

export const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().trim().optional(),
  status: orderStatusSchema.optional(),
  paymentStatus: paymentStatusSchema.optional(),
  shippingStatus: shippingStatusSchema.optional(),
  customerId: z.string().trim().optional(),
  assignedMemberId: z.string().trim().optional(),
  assignee: z.enum(["all", "me", "unassigned"]).optional(),
});

export const createOrderBodySchema = z.object({
  customerId: z.string().trim().optional(),
  assignedMemberId: z.string().trim().optional(),
  paymentMethod: z.string().trim().optional(),
  paymentStatus: paymentStatusSchema.optional(),
  shippingStatus: shippingStatusSchema.optional(),
  promotionCode: z.string().trim().min(2).transform(normalizePromotionCode).optional(),
  discountAmount: z.number().int().min(0).optional(),
  shippingFee: z.number().int().min(0).optional(),
  notes: optionalText,
  recipientName: optionalText,
  recipientPhone: optionalVnPhoneSchema,
  recipientAddress: optionalText,
  expectedDeliveryAt: z.string().datetime().optional(),
  items: z.array(orderItemSchema).min(1).max(100),
}).superRefine((value, ctx) => {
  if (value.promotionCode && (value.discountAmount ?? 0) > 0) {
    ctx.addIssue({
      code: "custom",
      path: ["discountAmount"],
      message: "Không thể áp dụng đồng thời mã khuyến mãi và giảm giá thủ công.",
    });
  }
});

export const updateOrderStatusBodySchema = z
  .object({
    status: orderStatusSchema.optional(),
    paymentStatus: paymentStatusSchema.optional(),
    shippingStatus: shippingStatusSchema.optional(),
    notes: optionalText,
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });

export const returnOrderBodySchema = z.object({
  reason: z.string().trim().min(3, "Return reason must be at least 3 characters"),
});

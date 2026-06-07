import { z } from "zod";
import { vnPhoneSchema } from "../../lib/validators";

export const publicPaymentProviderSchema = z.enum(["sepay"]);

export const orgSlugParamsSchema = z.object({
  orgSlug: z.string().trim().min(1),
});

export const organizationIdParamsSchema = z.object({
  organizationId: z.string().trim().min(1),
});

export const publicOrderParamsSchema = z.object({
  orgSlug: z.string().trim().min(1),
  orderId: z.string().trim().min(1),
});

export const createPublicOrderBodySchema = z.object({
  customerName: z.string().trim().min(2),
  customerPhone: vnPhoneSchema,
  customerAddress: z.string().trim().min(5),
  notes: z.string().trim().nullable().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        quantity: z.number().int().positive(),
      })
    )
    .min(1)
    .max(50),
});

export const initPublicPaymentBodySchema = z
  .object({
    provider: publicPaymentProviderSchema.optional(),
  })
  .default({});

export const demoPaymentCallbackBodySchema = z.object({
  paymentToken: z.string().trim().min(10),
  providerTransactionId: z.string().trim().min(1),
  status: z.enum(["paid", "failed"]),
  provider: publicPaymentProviderSchema.optional(),
});

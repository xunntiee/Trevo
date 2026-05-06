import { z } from "zod";

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()
  .optional();

export const productIdParamsSchema = z.object({
  id: z.string().trim().min(1),
});

export const listProductsQuerySchema = z.object({
  search: z.string().trim().optional(),
  categoryId: z.string().trim().optional(),
  includeInactive: z
    .union([z.literal("true"), z.literal("1"), z.literal("false"), z.literal("0")])
    .optional(),
});

export const createProductBodySchema = z.object({
  categoryId: optionalText,
  name: z.string().trim().min(2),
  sku: optionalText,
  barcode: optionalText,
  salePrice: z.number().min(0),
  costPrice: z.number().min(0),
  unit: optionalText,
  isActive: z.boolean().optional(),
});

export const updateProductBodySchema = z
  .object({
    categoryId: optionalText,
    name: z.string().trim().min(2).optional(),
    sku: optionalText,
    barcode: optionalText,
    salePrice: z.number().min(0).optional(),
    costPrice: z.number().min(0).optional(),
    unit: optionalText,
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });


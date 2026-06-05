import { z } from "zod";

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()
  .optional();

const optionalPositiveInt = z.number().int().positive().nullable().optional();
// Money is whole VND — always integer.
const optionalNonNegativeNumber = z.number().int().min(0).nullable().optional();
const requiredNonNegativeMoney = z.number().int().min(0);
const optionalDateTime = z.string().trim().datetime().nullable().optional();

export const productIdParamsSchema = z.object({
  id: z.string().trim().min(1),
});

export const listProductsQuerySchema = z.object({
  search: z.string().trim().optional(),
  categoryId: z.string().trim().optional(),
  includeInactive: z
    .union([z.literal("true"), z.literal("1"), z.literal("false"), z.literal("0")])
    .optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export const createProductBodySchema = z.object({
  categoryId: optionalText,
  name: z.string().trim().min(2),
  sku: optionalText,
  barcode: optionalText,
  shortDescription: optionalText,
  description: optionalText,
  internalNote: optionalText,
  brand: optionalText,
  supplierRef: optionalText,
  salePrice: requiredNonNegativeMoney,
  listPrice: optionalNonNegativeNumber,
  currentSellingPrice: optionalNonNegativeNumber,
  compareAtPrice: optionalNonNegativeNumber,
  promoPrice: optionalNonNegativeNumber,
  promoStartAt: optionalDateTime,
  promoEndAt: optionalDateTime,
  costPrice: requiredNonNegativeMoney,
  unit: optionalText,
  imageUrl: optionalText,
  minOrderQty: optionalPositiveInt,
  maxOrderQty: optionalPositiveInt,
  orderQtyStep: optionalPositiveInt,
  packSize: optionalPositiveInt,
  caseSize: optionalPositiveInt,
  reorderPoint: optionalPositiveInt,
  lowStockThreshold: optionalPositiveInt,
  safetyStock: optionalPositiveInt,
  taxCode: optionalText,
  isPublic: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
}).superRefine((value, ctx) => {
  if (
    value.maxOrderQty !== null &&
    value.maxOrderQty !== undefined &&
    value.minOrderQty !== null &&
    value.minOrderQty !== undefined &&
    value.maxOrderQty < value.minOrderQty
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["maxOrderQty"],
      message: "Maximum order quantity must be greater than or equal to minimum order quantity",
    });
  }

  if ((value.promoStartAt && !value.promoEndAt) || (!value.promoStartAt && value.promoEndAt)) {
    ctx.addIssue({
      code: "custom",
      path: ["promoStartAt"],
      message: "Provide both promo start and end dates, or leave both empty",
    });
  }
});

export const updateProductBodySchema = z
  .object({
    categoryId: optionalText,
    name: z.string().trim().min(2).optional(),
    sku: optionalText,
    barcode: optionalText,
    shortDescription: optionalText,
    description: optionalText,
    internalNote: optionalText,
    brand: optionalText,
    supplierRef: optionalText,
    salePrice: requiredNonNegativeMoney.optional(),
    listPrice: optionalNonNegativeNumber,
    currentSellingPrice: optionalNonNegativeNumber,
    compareAtPrice: optionalNonNegativeNumber,
    promoPrice: optionalNonNegativeNumber,
    promoStartAt: optionalDateTime,
    promoEndAt: optionalDateTime,
    costPrice: requiredNonNegativeMoney.optional(),
    unit: optionalText,
    imageUrl: optionalText,
    minOrderQty: optionalPositiveInt,
    maxOrderQty: optionalPositiveInt,
    orderQtyStep: optionalPositiveInt,
    packSize: optionalPositiveInt,
    caseSize: optionalPositiveInt,
    reorderPoint: optionalPositiveInt,
    lowStockThreshold: optionalPositiveInt,
    safetyStock: optionalPositiveInt,
    taxCode: optionalText,
    isPublic: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (
      value.maxOrderQty !== null &&
      value.maxOrderQty !== undefined &&
      value.minOrderQty !== null &&
      value.minOrderQty !== undefined &&
      value.maxOrderQty < value.minOrderQty
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["maxOrderQty"],
        message: "Maximum order quantity must be greater than or equal to minimum order quantity",
      });
    }

    if (
      value.promoStartAt !== undefined ||
      value.promoEndAt !== undefined
    ) {
      const hasStart = Boolean(value.promoStartAt);
      const hasEnd = Boolean(value.promoEndAt);
      if (hasStart !== hasEnd) {
        ctx.addIssue({
          code: "custom",
          path: ["promoStartAt"],
          message: "Provide both promo start and end dates, or leave both empty",
        });
      }
    }
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });

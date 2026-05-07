import { z } from "zod";

export const productFormSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters."),
  sku: z.string().trim().optional(),
  barcode: z.string().trim().optional(),
  brand: z.string().trim().optional(),
  unit: z.string().trim().min(1, "Unit is required.").optional(),
  categoryId: z.string().nullable().optional(),
  imageUrl: z.string().trim().optional(),
  shortDescription: z.string().trim().optional(),
  description: z.string().trim().optional(),
  salePrice: z.number().min(0, "Sale price cannot be negative."),
  listPrice: z.number().min(0, "List price cannot be negative."),
  currentSellingPrice: z.number().min(0, "Current selling price cannot be negative."),
  promoPrice: z.number().min(0, "Promo price cannot be negative.").nullable().optional(),
  promoStartAt: z.string().nullable().optional(),
  promoEndAt: z.string().nullable().optional(),
  costPrice: z.number().min(0, "Cost price cannot be negative."),
  minOrderQty: z.number().int().positive("Minimum order quantity must be at least 1."),
  orderQtyStep: z.number().int().positive("Order quantity step must be at least 1."),
  lowStockThreshold: z.number().int().min(0, "Low stock threshold cannot be negative.").nullable().optional(),
  reorderPoint: z.number().int().min(0, "Reorder point cannot be negative.").nullable().optional(),
  isPublic: z.boolean(),
  isFeatured: z.boolean(),
}).superRefine((value, ctx) => {
  if ((value.promoStartAt && !value.promoEndAt) || (!value.promoStartAt && value.promoEndAt)) {
    ctx.addIssue({
      code: "custom",
      path: ["promoStartAt"],
      message: "Provide both promo start and end dates, or leave both empty.",
    });
  }
});

export const categoryFormSchema = z
  .object({
    name: z.string().trim().min(2, "Category name must be at least 2 characters."),
    description: z.string().trim().nullable().optional(),
    parentCategoryId: z.string().nullable().optional(),
    editingCategoryId: z.string().nullable().optional(),
  })
  .refine(
    (value) =>
      !value.editingCategoryId ||
      !value.parentCategoryId ||
      value.editingCategoryId !== value.parentCategoryId,
    {
      message: "A category cannot be its own parent.",
      path: ["parentCategoryId"],
    }
  );

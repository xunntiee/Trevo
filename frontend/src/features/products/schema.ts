import { z } from "zod";

export const productFormSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters."),
  sku: z.string().trim().optional(),
  unit: z.string().trim().min(1, "Unit is required.").optional(),
  categoryId: z.string().nullable().optional(),
  salePrice: z.number().min(0, "Sale price cannot be negative."),
  costPrice: z.number().min(0, "Cost price cannot be negative."),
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


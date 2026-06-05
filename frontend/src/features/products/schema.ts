import { z } from "zod";

export const productFormSchema = z.object({
  name: z.string().trim().min(2, "Tên phải có ít nhất 2 ký tự."),
  sku: z.string().trim().optional(),
  barcode: z.string().trim().optional(),
  brand: z.string().trim().optional(),
  supplierRef: z.string().nullable().optional(),
  unit: z.string().trim().min(1, "Đơn vị là bắt buộc.").optional(),
  categoryId: z.string().nullable().optional(),
  imageUrl: z.string().trim().optional(),
  shortDescription: z.string().trim().optional(),
  description: z.string().trim().optional(),
  salePrice: z.number().int("Giá bán phải là số nguyên VND.").min(0, "Giá bán không được âm."),
  listPrice: z.number().int("Giá niêm yết phải là số nguyên VND.").min(0, "Giá niêm yết không được âm."),
  currentSellingPrice: z.number().int("Giá bán hiện tại phải là số nguyên VND.").min(0, "Giá bán hiện tại không được âm."),
  promoPrice: z.number().int("Giá khuyến mãi phải là số nguyên VND.").min(0, "Giá khuyến mãi không được âm.").nullable().optional(),
  promoStartAt: z.string().nullable().optional(),
  promoEndAt: z.string().nullable().optional(),
  costPrice: z.number().int("Giá vốn phải là số nguyên VND.").min(0, "Giá vốn không được âm."),
  minOrderQty: z.number().int().positive("Số lượng tối thiểu phải từ 1 trở lên."),
  orderQtyStep: z.number().int().positive("Bước đặt hàng phải từ 1 trở lên."),
  lowStockThreshold: z.number().int().min(0, "Ngưỡng tồn thấp không được âm.").nullable().optional(),
  reorderPoint: z.number().int().min(0, "Điểm đặt lại hàng không được âm.").nullable().optional(),
  isPublic: z.boolean(),
  isFeatured: z.boolean(),
}).superRefine((value, ctx) => {
  if ((value.promoStartAt && !value.promoEndAt) || (!value.promoStartAt && value.promoEndAt)) {
    ctx.addIssue({
      code: "custom",
      path: ["promoStartAt"],
      message: "Cần nhập cả ngày bắt đầu và kết thúc khuyến mãi, hoặc để trống cả hai.",
    });
  }
});

export const categoryFormSchema = z
  .object({
    name: z.string().trim().min(2, "Tên danh mục phải có ít nhất 2 ký tự."),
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
      message: "Danh mục không thể là cha của chính nó.",
      path: ["parentCategoryId"],
    }
  );

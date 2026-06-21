import { z } from "zod";

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()
  .optional();

export const purchaseOrderIdParamsSchema = z.object({
  id: z.string().trim().min(1),
});

export const listPurchaseOrdersQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().trim().optional(),
  supplierId: z.string().trim().optional(),
  status: z
    .enum(["draft", "ordered", "partially_received", "received", "cancelled"])
    .optional(),
});

export const createPurchaseOrderBodySchema = z
  .object({
    supplierId: z.string().trim().min(1),
    notes: optionalText,
    items: z
      .array(
        z.object({
          productId: z.string().trim().min(1),
          quantity: z.number().int().positive(),
          unitCost: z.number().int().min(0).optional(),
        })
      )
      .min(1)
      .max(100),
  })
  .superRefine((value, ctx) => {
    const seenProductIds = new Set<string>();

    value.items.forEach((item, index) => {
      if (seenProductIds.has(item.productId)) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "productId"],
          message: "Mỗi sản phẩm chỉ nên xuất hiện một lần trong phiếu nhập.",
        });
      }
      seenProductIds.add(item.productId);
    });
  });

export const receivePurchaseOrderBodySchema = z
  .object({
    items: z
      .array(
        z.object({
          itemId: z.string().trim().min(1),
          quantity: z.number().int().positive(),
        })
      )
      .min(1)
      .max(100)
      .optional(),
  })
  .superRefine((value, ctx) => {
    const seenItemIds = new Set<string>();

    value.items?.forEach((item, index) => {
      if (seenItemIds.has(item.itemId)) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "itemId"],
          message: "Moi dong nhan hang chi duoc khai bao mot lan.",
        });
      }
      seenItemIds.add(item.itemId);
    });
  });

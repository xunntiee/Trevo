import { z } from "zod";

export const listStockTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  productId: z.string().trim().optional(),
});

export const stockQuantitiesQuerySchema = z.object({
  productIds: z.string().trim().optional(),
});

export const createStockTransactionBodySchema = z.object({
  productId: z.string().trim().min(1),
  type: z.enum(["in", "out", "adjustment"]),
  quantity: z.number().int().refine((value) => value !== 0, {
    message: "quantity must not be zero",
  }),
  referenceType: z.string().trim().optional(),
  referenceId: z.string().trim().nullable().optional(),
  notes: z.string().trim().nullable().optional(),
});


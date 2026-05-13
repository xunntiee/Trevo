import { z } from "zod";

const optionalDateTime = z.string().trim().datetime().optional();

export const cashflowSummaryQuerySchema = z.object({
  from: optionalDateTime,
  to: optionalDateTime,
});

export const listCashflowQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().trim().optional(),
  categoryId: z.string().trim().optional(),
  status: z.enum(["all", "pending", "completed"]).optional(),
});

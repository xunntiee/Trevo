import { z } from "zod";

export const dashboardSummaryQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  previousFrom: z.string().datetime().optional(),
  previousTo: z.string().datetime().optional(),
});

export const dashboardRangeQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type DashboardSummaryQuery = z.infer<typeof dashboardSummaryQuerySchema>;
export type DashboardRangeQuery = z.infer<typeof dashboardRangeQuerySchema>;

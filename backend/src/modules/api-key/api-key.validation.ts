import { z } from "zod";

export const apiKeyIdParamsSchema = z.object({
  id: z.string().trim().min(1),
});

export const createApiKeyBodySchema = z.object({
  name: z.string().trim().min(3),
  allowedIps: z.array(z.string().trim().min(1)).optional(),
  allowedOrigins: z.array(z.string().trim().min(1)).optional(),
  expiresAt: z.string().datetime().optional(),
});


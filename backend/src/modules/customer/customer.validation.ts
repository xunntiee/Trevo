import { z } from "zod";

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()
  .optional();

export const customerIdParamsSchema = z.object({
  id: z.string().trim().min(1),
});

export const listCustomersQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().trim().optional(),
});

export const createCustomerBodySchema = z.object({
  name: z.string().trim().min(2),
  phone: optionalText,
  email: optionalText,
  address: optionalText,
  notes: optionalText,
});

export const updateCustomerBodySchema = z
  .object({
    name: z.string().trim().min(2).optional(),
    phone: optionalText,
    email: optionalText,
    address: optionalText,
    notes: optionalText,
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });


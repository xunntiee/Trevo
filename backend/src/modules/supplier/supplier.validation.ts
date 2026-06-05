import { z } from "zod";
import { optionalVnPhoneSchema } from "../../lib/validators";

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()
  .optional();

export const supplierIdParamsSchema = z.object({
  id: z.string().trim().min(1),
});

export const listSuppliersQuerySchema = z.object({
  search: z.string().trim().optional(),
});

export const createSupplierBodySchema = z.object({
  code: optionalText,
  name: z.string().trim().min(2),
  contactPerson: optionalText,
  phone: optionalVnPhoneSchema,
  email: z.string().trim().email().nullable().optional(),
  address: optionalText,
  notes: optionalText,
});

export const updateSupplierBodySchema = z
  .object({
    code: optionalText,
    name: z.string().trim().min(2).optional(),
    contactPerson: optionalText,
    phone: optionalVnPhoneSchema,
    email: z.string().trim().email().nullable().optional(),
    address: optionalText,
    notes: optionalText,
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });

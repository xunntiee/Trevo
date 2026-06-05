import { z } from "zod";
import { optionalVnPhoneSchema } from "../../lib/validators";

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()
  .optional();

const customerTypeSchema = z.enum(["retail", "wholesale", "distributor", "company"]);
const customerStatusSchema = z.enum(["active", "blocked", "archived"]);
// Money is whole VND.
const optionalNonNegativeNumber = z.number().int().min(0).nullable().optional();
const optionalNonNegativeInt = z.number().int().min(0).nullable().optional();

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
  customerCode: optionalText,
  customerType: customerTypeSchema.optional(),
  status: customerStatusSchema.optional(),
  phone: optionalVnPhoneSchema,
  email: optionalText,
  address: optionalText,
  notes: optionalText,
  companyName: optionalText,
  taxCode: optionalText,
  contactPerson: optionalText,
  avatarUrl: optionalText,
  sourceChannel: optionalText,
  preferredPaymentMethod: optionalText,
  paymentTermsDays: optionalNonNegativeInt,
  creditLimit: optionalNonNegativeNumber,
  currentDebt: optionalNonNegativeNumber,
});

export const updateCustomerBodySchema = z
  .object({
    name: z.string().trim().min(2).optional(),
    customerCode: optionalText,
    customerType: customerTypeSchema.optional(),
    status: customerStatusSchema.optional(),
    phone: optionalVnPhoneSchema,
    email: optionalText,
    address: optionalText,
    notes: optionalText,
    companyName: optionalText,
    taxCode: optionalText,
    contactPerson: optionalText,
    avatarUrl: optionalText,
    sourceChannel: optionalText,
    preferredPaymentMethod: optionalText,
    paymentTermsDays: optionalNonNegativeInt,
    creditLimit: optionalNonNegativeNumber,
    currentDebt: optionalNonNegativeNumber,
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });

export const redeemCustomerLoyaltyBodySchema = z.object({
  points: z.coerce.number().int().positive(),
  note: optionalText,
});

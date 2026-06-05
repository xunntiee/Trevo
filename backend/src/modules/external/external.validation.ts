import { z } from "zod";
import { optionalVnPhoneSchema } from "../../lib/validators";

const paymentStatusSchema = z.enum(["pending", "paid", "failed", "refunded"]);
const shippingStatusSchema = z.enum([
  "pending",
  "shipping",
  "completed",
  "cancelled",
  "returned",
]);

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()
  .optional();

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

export const listExternalProductsQuerySchema = z.object({
  search: z.string().trim().optional(),
  categoryId: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const getExternalProductParamsSchema = z.object({
  id: z.string().trim().min(1),
});

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export const getExternalCategoryParamsSchema = z.object({
  id: z.string().trim().min(1),
});

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export const createExternalOrderBodySchema = z.object({
  customerId: z.string().trim().optional(),
  assignedMemberId: z.string().trim().optional(),
  paymentMethod: z.string().trim().optional(),
  paymentStatus: paymentStatusSchema.optional(),
  shippingStatus: shippingStatusSchema.optional(),
  discountAmount: z.number().int().min(0).optional(),
  shippingFee: z.number().int().min(0).optional(),
  notes: optionalText,
  recipientName: optionalText,
  recipientPhone: optionalVnPhoneSchema,
  recipientAddress: optionalText,
  expectedDeliveryAt: z.string().datetime().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        quantity: z.number().int().positive(),
        unitPrice: z.number().int().min(0).optional(),
      })
    )
    .min(1)
    .max(100),
});

const orderStatusSchema = z.enum(["draft", "pending", "confirmed", "completed", "cancelled"]);

export const listExternalOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  status: orderStatusSchema.optional(),
  paymentStatus: paymentStatusSchema.optional(),
  shippingStatus: shippingStatusSchema.optional(),
});

export const getExternalOrderParamsSchema = z.object({
  id: z.string().trim().min(1),
});

export const updateExternalOrderStatusBodySchema = z
  .object({
    status: z.enum(["pending", "confirmed", "completed", "cancelled"]).optional(),
    paymentStatus: paymentStatusSchema.optional(),
    shippingStatus: shippingStatusSchema.optional(),
    notes: optionalText,
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

export const createExternalCustomerBodySchema = z.object({
  name: z.string().trim().min(1),
  customerCode: optionalText,
  customerType: z.enum(["retail", "wholesale", "distributor", "company"]).optional(),
  phone: optionalVnPhoneSchema,
  email: optionalText,
  address: optionalText,
  notes: optionalText,
  companyName: optionalText,
  taxCode: optionalText,
  contactPerson: optionalText,
});

export const listExternalCustomersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().trim().optional(),
});

export const getExternalCustomerParamsSchema = z.object({
  id: z.string().trim().min(1),
});

// ---------------------------------------------------------------------------
// Stock
// ---------------------------------------------------------------------------

export const getExternalStockQuerySchema = z.object({
  productIds: z.string().trim().optional(),
});

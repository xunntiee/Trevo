import { z } from "zod";

const optionalTrimmedText = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()
  .optional();

const ipv4Pattern =
  /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

function validateCsvEntries(value: string | undefined, predicate: (entry: string) => boolean) {
  if (!value) {
    return true;
  }

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .every(predicate);
}

export const customerFormSchema = z.object({
  name: z.string().trim().min(2, "Customer name must be at least 2 characters."),
  phone: optionalTrimmedText.refine(
    (value) => !value || value.length >= 5,
    "Phone number must be at least 5 characters."
  ),
  email: optionalTrimmedText.refine(
    (value) => !value || z.email().safeParse(value).success,
    "Email must be valid."
  ),
  address: optionalTrimmedText,
  notes: optionalTrimmedText,
});

export const apiKeyFormSchema = z.object({
  name: z.string().trim().min(3, "API key name must be at least 3 characters."),
  allowedIps: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) =>
        validateCsvEntries(value, (entry) => entry === "localhost" || ipv4Pattern.test(entry)),
      "Allowed IPs must be comma-separated IPv4 addresses or localhost."
    ),
  allowedOrigins: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) =>
        validateCsvEntries(value, (entry) => {
          try {
            const parsed = new URL(entry);
            return parsed.protocol === "http:" || parsed.protocol === "https:";
          } catch {
            return false;
          }
        }),
      "Allowed origins must be comma-separated valid http/https URLs."
    ),
});

export const posOrderFormSchema = z
  .object({
    customerId: z.string().min(1),
    assignedMemberId: z.string().trim().min(1, "Assignee is required."),
    paymentMethod: z.string().trim().min(1, "Payment method is required."),
    paymentStatus: z.enum(["pending", "paid"]),
    discountAmount: z.number().min(0, "Discount cannot be negative."),
    shippingFee: z.number().min(0, "Shipping fee cannot be negative."),
    notes: optionalTrimmedText,
    recipientName: optionalTrimmedText,
    recipientPhone: optionalTrimmedText,
    recipientAddress: optionalTrimmedText,
    expectedDeliveryDate: z.string().optional(),
    expectedDeliveryTime: z.string().optional(),
    items: z
      .array(
        z.object({
          productId: z.string().trim().min(1),
          productName: z.string().trim().min(1),
          unitPrice: z.number().min(0),
          quantity: z.number().int().positive(),
        })
      )
      .min(1, "Order needs at least one product."),
  })
  .superRefine((value, ctx) => {
    if (value.customerId === "guest") {
      if (!value.recipientName || value.recipientName.length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["recipientName"],
          message: "Guest orders require a recipient name.",
        });
      }

      if (!value.recipientPhone || value.recipientPhone.length < 5) {
        ctx.addIssue({
          code: "custom",
          path: ["recipientPhone"],
          message: "Guest orders require a valid recipient phone number.",
        });
      }
    }

    if ((value.expectedDeliveryDate && !value.expectedDeliveryTime) || (!value.expectedDeliveryDate && value.expectedDeliveryTime)) {
      ctx.addIssue({
        code: "custom",
        path: ["expectedDeliveryDate"],
        message: "Provide both delivery date and time, or leave both empty.",
      });
    }
  });

export const publicOrderFormSchema = z.object({
  customerName: z.string().trim().min(2, "Customer name must be at least 2 characters."),
  customerPhone: z.string().trim().min(5, "Phone number must be at least 5 characters."),
  customerAddress: z.string().trim().min(5, "Address must be at least 5 characters."),
  notes: optionalTrimmedText,
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        quantity: z.number().int().positive(),
      })
    )
    .min(1, "Choose at least one product before placing the order."),
});

import { z } from "zod";
import {
  workspacePermissionResources,
  type WorkspacePermissionResource,
} from "@/lib/workspace-permissions";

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
  customerCode: optionalTrimmedText,
  customerType: z.enum(["retail", "wholesale", "distributor", "company"]),
  status: z.enum(["active", "blocked", "archived"]),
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
  companyName: optionalTrimmedText,
  taxCode: optionalTrimmedText,
  contactPerson: optionalTrimmedText,
  avatarUrl: optionalTrimmedText.refine(
    (value) => !value || z.url().safeParse(value).success,
    "Avatar URL must be valid."
  ),
  sourceChannel: optionalTrimmedText,
  preferredPaymentMethod: optionalTrimmedText,
  paymentTermsDays: z.number().int().min(0).nullable().optional(),
  creditLimit: z.number().min(0).nullable().optional(),
  currentDebt: z.number().min(0).nullable().optional(),
  loyaltyTier: optionalTrimmedText,
  loyaltyPoints: z.number().int().min(0).nullable().optional(),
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

export const organizationInfoFormSchema = z.object({
  name: z.string().trim().min(2, "Organization name must be at least 2 characters."),
  slug: z
    .string()
    .trim()
    .min(2, "Slug must be at least 2 characters.")
    .regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens."),
  logo: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) => !value || z.url().safeParse(value).success,
      "Logo must be a valid URL."
    ),
  legalName: z.string().trim().optional(),
  organizationCode: z.string().trim().optional(),
  taxId: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || z.email().safeParse(value).success, "Email must be valid."),
  address: z.string().trim().optional(),
  website: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || z.url().safeParse(value).success, "Website must be a valid URL."),
  supportPhone: z.string().trim().optional(),
  supportEmail: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || z.email().safeParse(value).success, "Support email must be valid."),
  currencyCode: z.string().trim().min(3, "Currency code must be at least 3 characters."),
  locale: z.string().trim().min(2, "Locale is required."),
  timezone: z.string().trim().min(2, "Timezone is required."),
  coverImageUrl: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) => !value || z.url().safeParse(value).success,
      "Cover image must be a valid URL."
    ),
  brandColor: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) => !value || /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(value),
      "Brand color must be a valid hex color."
    ),
  storefrontHeadline: z.string().trim().optional(),
  orderPrefix: z.string().trim().min(2, "Order prefix is required."),
  invoicePrefix: z.string().trim().min(2, "Invoice prefix is required."),
});

export const organizationPaymentFormSchema = z.object({
  bankName: z.string().trim().min(2, "Bank name must be at least 2 characters."),
  accountNumber: z.string().trim().min(4, "Account number must be at least 4 characters."),
  accountHolder: z.string().trim().min(2, "Account holder must be at least 2 characters."),
  webhookSecret: z.string().trim().min(6, "Webhook secret must be at least 6 characters."),
});

export const accountProfileFormSchema = z.object({
  name: z.string().trim().min(2, "Display name must be at least 2 characters."),
});

export const accountPasswordFormSchema = z
  .object({
    currentPassword: z.string().min(6, "Current password is required."),
    newPassword: z.string().min(6, "New password must be at least 6 characters."),
    confirmPassword: z.string().min(6, "Please confirm your new password."),
  })
  .superRefine((value, ctx) => {
    if (value.newPassword !== value.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Password confirmation does not match.",
      });
    }
  });

export const workspaceDepartmentFormSchema = z.object({
  name: z.string().trim().min(2, "Department name must be at least 2 characters."),
  code: optionalTrimmedText,
  description: optionalTrimmedText,
  parentDepartmentId: optionalTrimmedText,
  managerMemberId: optionalTrimmedText,
  isActive: z.boolean(),
});

const workspacePermissionActionSchema = z.object({
  view: z.boolean(),
  create: z.boolean(),
  update: z.boolean(),
  delete: z.boolean(),
});

const workspacePermissionMatrixShape = Object.fromEntries(
  workspacePermissionResources.map((resource) => [resource, workspacePermissionActionSchema]),
) as Record<WorkspacePermissionResource, typeof workspacePermissionActionSchema>;

export const workspacePermissionMatrixSchema = z.object(workspacePermissionMatrixShape);

export const workspaceJobRoleFormSchema = z.object({
  name: z.string().trim().min(2, "Job role name must be at least 2 characters."),
  description: optionalTrimmedText,
  permissions: workspacePermissionMatrixSchema,
  isActive: z.boolean(),
});

export const workspaceMemberProfileFormSchema = z.object({
  avatarUrl: optionalTrimmedText.refine(
    (value) => !value || z.url().safeParse(value).success,
    "Avatar URL must be valid."
  ),
  memberCode: optionalTrimmedText,
  employeeCode: optionalTrimmedText,
  jobTitle: optionalTrimmedText,
  phone: optionalTrimmedText.refine(
    (value) => !value || value.length >= 5,
    "Phone number must be at least 5 characters."
  ),
  address: optionalTrimmedText,
  status: z.enum(["active", "probation", "on-leave", "inactive"]),
  departmentId: optionalTrimmedText,
  jobRoleId: optionalTrimmedText,
  joinedAt: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value),
      "Joined date must be a valid date."
    ),
});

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
const delimitedEntriesPattern = /[\n,]+/;

function validateDelimitedEntries(
  value: string | undefined,
  predicate: (entry: string) => boolean,
) {
  if (!value) {
    return true;
  }

  return value
    .split(delimitedEntriesPattern)
    .map((item) => item.trim())
    .filter(Boolean)
    .every(predicate);
}

export const customerFormSchema = z.object({
  name: z.string().trim().min(2, "Tên khách hàng phải có ít nhất 2 ký tự."),
  customerCode: optionalTrimmedText,
  customerType: z.enum(["retail", "wholesale", "distributor", "company"]),
  status: z.enum(["active", "blocked", "archived"]),
  phone: optionalTrimmedText.refine(
    (value) => !value || value.length >= 5,
    "Số điện thoại phải có ít nhất 5 ký tự."
  ),
  email: optionalTrimmedText.refine(
    (value) => !value || z.email().safeParse(value).success,
    "Email không hợp lệ."
  ),
  address: optionalTrimmedText,
  notes: optionalTrimmedText,
  companyName: optionalTrimmedText,
  taxCode: optionalTrimmedText,
  contactPerson: optionalTrimmedText,
  avatarUrl: optionalTrimmedText.refine(
    (value) => !value || z.url().safeParse(value).success,
    "URL ảnh đại diện không hợp lệ."
  ),
  sourceChannel: optionalTrimmedText,
  preferredPaymentMethod: optionalTrimmedText,
  paymentTermsDays: z.number().int().min(0).nullable().optional(),
  creditLimit: z.number().int("Hạn mức công nợ phải là số nguyên VND.").min(0).nullable().optional(),
  currentDebt: z.number().int("Công nợ hiện tại phải là số nguyên VND.").min(0).nullable().optional(),
  loyaltyTier: optionalTrimmedText,
  loyaltyPoints: z.number().int().min(0).nullable().optional(),
});

export const apiKeyFormSchema = z.object({
  name: z.string().trim().min(3, "Tên API key phải có ít nhất 3 ký tự."),
  allowedIps: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) =>
        validateDelimitedEntries(
          value,
          (entry) => entry === "localhost" || ipv4Pattern.test(entry),
        ),
      "IP cho phép phải là danh sách IPv4 hoặc localhost, cách nhau bằng dấu phẩy."
    ),
  allowedOrigins: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) =>
        validateDelimitedEntries(value, (entry) => {
          try {
            const parsed = new URL(entry);
            return parsed.protocol === "http:" || parsed.protocol === "https:";
          } catch {
            return false;
          }
        }),
      "Origin cho phép phải là danh sách URL http/https hợp lệ, cách nhau bằng dấu phẩy."
    ),
});

export const posOrderFormSchema = z
  .object({
    customerId: z.string().min(1),
    assignedMemberId: z.string().trim().min(1, "Vui lòng chọn người phụ trách."),
    paymentMethod: z.string().trim().min(1, "Vui lòng chọn phương thức thanh toán."),
    paymentStatus: z.enum(["pending", "paid"]),
    discountAmount: z.number().int("Giảm giá phải là số nguyên VND.").min(0, "Giảm giá không được âm."),
    shippingFee: z.number().int("Phí giao hàng phải là số nguyên VND.").min(0, "Phí giao hàng không được âm."),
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
          unitPrice: z.number().int("Đơn giá phải là số nguyên VND.").min(0),
          quantity: z.number().int().positive(),
        })
      )
      .min(1, "Đơn hàng cần ít nhất một sản phẩm."),
  })
  .superRefine((value, ctx) => {
    if (value.customerId === "guest") {
      if (!value.recipientName || value.recipientName.length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["recipientName"],
          message: "Đơn khách vãng lai cần có tên người nhận.",
        });
      }

      if (!value.recipientPhone || value.recipientPhone.length < 5) {
        ctx.addIssue({
          code: "custom",
          path: ["recipientPhone"],
          message: "Đơn khách vãng lai cần có số điện thoại người nhận.",
        });
      }
    }

    if ((value.expectedDeliveryDate && !value.expectedDeliveryTime) || (!value.expectedDeliveryDate && value.expectedDeliveryTime)) {
      ctx.addIssue({
        code: "custom",
        path: ["expectedDeliveryDate"],
        message: "Vui lòng nhập cả ngày và giờ giao hàng, hoặc để trống cả hai.",
      });
    }
  });

export const publicOrderFormSchema = z.object({
  customerName: z.string().trim().min(2, "Tên khách hàng phải có ít nhất 2 ký tự."),
  customerPhone: z.string().trim().min(5, "Số điện thoại phải có ít nhất 5 ký tự."),
  customerAddress: z.string().trim().min(5, "Địa chỉ phải có ít nhất 5 ký tự."),
  notes: optionalTrimmedText,
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        quantity: z.number().int().positive(),
      })
    )
    .min(1, "Vui lòng chọn ít nhất một sản phẩm trước khi đặt hàng."),
});

export const organizationInfoFormSchema = z.object({
  name: z.string().trim().min(2, "Tên tổ chức phải có ít nhất 2 ký tự."),
  slug: z
    .string()
    .trim()
    .min(2, "Đường dẫn phải có ít nhất 2 ký tự.")
    .regex(/^[a-z0-9-]+$/, "Đường dẫn chỉ được chứa chữ thường, số và dấu gạch ngang."),
  logo: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) => !value || z.url().safeParse(value).success,
      "URL logo không hợp lệ."
    ),
  legalName: z.string().trim().optional(),
  organizationCode: z.string().trim().optional(),
  taxId: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || z.email().safeParse(value).success, "Email không hợp lệ."),
  address: z.string().trim().optional(),
  website: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || z.url().safeParse(value).success, "URL website không hợp lệ."),
  supportPhone: z.string().trim().optional(),
  supportEmail: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || z.email().safeParse(value).success, "Email hỗ trợ không hợp lệ."),
  currencyCode: z.string().trim().min(3, "Mã tiền tệ phải có ít nhất 3 ký tự."),
  locale: z.string().trim().min(2, "Vui lòng chọn ngôn ngữ."),
  timezone: z.string().trim().min(2, "Vui lòng chọn múi giờ."),
  coverImageUrl: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) => !value || z.url().safeParse(value).success,
      "URL ảnh bìa không hợp lệ."
    ),
  brandColor: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) => !value || /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(value),
      "Màu thương hiệu phải là mã hex hợp lệ."
    ),
  storefrontHeadline: z.string().trim().optional(),
  publicStorefrontOrigins: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) =>
        validateDelimitedEntries(value, (entry) => {
          try {
            const parsed = new URL(entry);
            return parsed.protocol === "http:" || parsed.protocol === "https:";
          } catch {
            return false;
          }
        }),
      "Danh sách origin storefront công khai phải là các URL http/https hợp lệ, phân tách bằng dấu phẩy hoặc xuống dòng."
    ),
  orderPrefix: z.string().trim().min(2, "Tiền tố đơn hàng là bắt buộc."),
  invoicePrefix: z.string().trim().min(2, "Tiền tố hoá đơn là bắt buộc."),
});

export const accountProfileFormSchema = z.object({
  name: z.string().trim().min(2, "Tên hiển thị phải có ít nhất 2 ký tự."),
});

export const accountPasswordFormSchema = z
  .object({
    currentPassword: z.string().min(6, "Vui lòng nhập mật khẩu hiện tại."),
    newPassword: z.string().min(6, "Mật khẩu mới phải có ít nhất 6 ký tự."),
    confirmPassword: z.string().min(6, "Vui lòng xác nhận mật khẩu mới."),
  })
  .superRefine((value, ctx) => {
    if (value.newPassword !== value.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Mật khẩu xác nhận không khớp.",
      });
    }
  });

export const workspaceDepartmentFormSchema = z.object({
  name: z.string().trim().min(2, "Tên phòng ban phải có ít nhất 2 ký tự."),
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
  name: z.string().trim().min(2, "Tên vai trò phải có ít nhất 2 ký tự."),
  description: optionalTrimmedText,
  permissions: workspacePermissionMatrixSchema,
  isActive: z.boolean(),
});

export const workspaceMemberProfileFormSchema = z.object({
  avatarUrl: optionalTrimmedText.refine(
    (value) => !value || z.url().safeParse(value).success,
    "URL ảnh đại diện không hợp lệ."
  ),
  memberCode: optionalTrimmedText,
  employeeCode: optionalTrimmedText,
  jobTitle: optionalTrimmedText,
  phone: optionalTrimmedText.refine(
    (value) => !value || value.length >= 5,
    "Số điện thoại phải có ít nhất 5 ký tự."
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
      "Ngày gia nhập không hợp lệ."
    ),
});

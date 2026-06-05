import { z } from "zod";
import { optionalVnPhoneSchema } from "../../lib/validators";
import {
  permissionResources,
  type PermissionResource,
} from "../../lib/permission-matrix";

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()
  .optional();

export const departmentIdParamsSchema = z.object({
  id: z.string().trim().min(1),
});

export const memberProfileParamsSchema = z.object({
  memberId: z.string().trim().min(1),
});

export const createDepartmentBodySchema = z.object({
  name: z.string().trim().min(2),
  code: optionalText,
  description: optionalText,
  parentDepartmentId: optionalText,
  managerMemberId: optionalText,
});

export const updateDepartmentBodySchema = z
  .object({
    name: z.string().trim().min(2).optional(),
    code: optionalText,
    description: optionalText,
    parentDepartmentId: optionalText,
    managerMemberId: optionalText,
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });

const permissionActionSchema = z.object({
  view: z.boolean().optional(),
  create: z.boolean().optional(),
  update: z.boolean().optional(),
  delete: z.boolean().optional(),
});

const permissionMatrixShape = Object.fromEntries(
  permissionResources.map((resource) => [resource, permissionActionSchema.optional()])
) as Record<PermissionResource, z.ZodOptional<typeof permissionActionSchema>>;

export const permissionMatrixSchema = z.object(permissionMatrixShape);

export const createJobRoleBodySchema = z.object({
  name: z.string().trim().min(2),
  description: optionalText,
  permissions: permissionMatrixSchema.optional(),
});

export const updateJobRoleBodySchema = z
  .object({
    name: z.string().trim().min(2).optional(),
    description: optionalText,
    permissions: permissionMatrixSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });

export const memberProfileBodySchema = z
  .object({
    avatarUrl: optionalText,
    memberCode: optionalText,
    employeeCode: optionalText,
    jobTitle: optionalText,
    phone: optionalVnPhoneSchema,
    address: optionalText,
    status: optionalText,
    departmentId: optionalText,
    jobRoleId: optionalText,
    joinedAt: z.string().trim().datetime().nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });

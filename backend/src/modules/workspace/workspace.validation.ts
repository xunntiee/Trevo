import { z } from "zod";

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

export const updateDepartmentBodySchema = z.object({
  name: z.string().trim().min(2),
  code: optionalText,
  description: optionalText,
  parentDepartmentId: optionalText,
  managerMemberId: optionalText,
  isActive: z.boolean().optional(),
});

export const createJobRoleBodySchema = z.object({
  name: z.string().trim().min(2),
  description: optionalText,
});

export const updateJobRoleBodySchema = z.object({
  name: z.string().trim().min(2),
  description: optionalText,
  isActive: z.boolean().optional(),
});

export const memberProfileBodySchema = z.object({
  avatarUrl: optionalText,
  memberCode: optionalText,
  employeeCode: optionalText,
  jobTitle: optionalText,
  phone: optionalText,
  address: optionalText,
  status: optionalText,
  departmentId: optionalText,
  jobRoleId: optionalText,
  joinedAt: z.string().trim().datetime().nullable().optional(),
});

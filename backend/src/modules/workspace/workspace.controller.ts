import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import {
  createDepartmentService,
  createJobRoleService,
  deleteDepartmentService,
  deleteJobRoleService,
  getWorkspaceAccessService,
  listDepartmentsService,
  listJobRolesService,
  listWorkspaceMembersService,
  updateDepartmentService,
  updateJobRoleService,
  updateMemberProfileService,
} from "./workspace.service";
import {
  createDepartmentBodySchema,
  createJobRoleBodySchema,
  departmentIdParamsSchema,
  memberProfileBodySchema,
  memberProfileParamsSchema,
  updateDepartmentBodySchema,
  updateJobRoleBodySchema,
} from "./workspace.validation";

export const getWorkspaceAccessController: RequestHandler = async (req, res) => {
  const data = await getWorkspaceAccessService(req.organizationId!, req.userId);
  sendSuccess(res, data);
};

export const listWorkspaceMembersController: RequestHandler = async (req, res) => {
  const data = await listWorkspaceMembersService(req.organizationId!, req.userId);
  sendSuccess(res, data);
};

export const listDepartmentsController: RequestHandler = async (req, res) => {
  const data = await listDepartmentsService(req.organizationId!, req.userId);
  sendSuccess(res, data);
};

export const createDepartmentController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof createDepartmentBodySchema>;
  const data = await createDepartmentService({
    organizationId: req.organizationId!,
    userId: req.userId,
    name: body.name,
    code: body.code ?? null,
    description: body.description ?? null,
    parentDepartmentId: body.parentDepartmentId ?? null,
    managerMemberId: body.managerMemberId ?? null,
  });
  sendSuccess(res, data, { statusCode: 201 });
};

export const updateDepartmentController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof updateDepartmentBodySchema>;
  const params = req.params as z.infer<typeof departmentIdParamsSchema>;
  const data = await updateDepartmentService({
    organizationId: req.organizationId!,
    userId: req.userId,
    id: params.id,
    name: body.name,
    code: body.code ?? null,
    description: body.description ?? null,
    parentDepartmentId: body.parentDepartmentId ?? null,
    managerMemberId: body.managerMemberId ?? null,
    isActive: body.isActive,
  });
  sendSuccess(res, data);
};

export const deleteDepartmentController: RequestHandler = async (req, res) => {
  const params = req.params as z.infer<typeof departmentIdParamsSchema>;
  const data = await deleteDepartmentService(req.organizationId!, req.userId, params.id);
  sendSuccess(res, data);
};

export const listJobRolesController: RequestHandler = async (req, res) => {
  const data = await listJobRolesService(req.organizationId!, req.userId);
  sendSuccess(res, data);
};

export const createJobRoleController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof createJobRoleBodySchema>;
  const data = await createJobRoleService({
    organizationId: req.organizationId!,
    userId: req.userId,
    name: body.name,
    description: body.description ?? null,
    permissions: body.permissions,
  });
  sendSuccess(res, data, { statusCode: 201 });
};

export const updateJobRoleController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof updateJobRoleBodySchema>;
  const params = req.params as z.infer<typeof departmentIdParamsSchema>;
  const data = await updateJobRoleService({
    organizationId: req.organizationId!,
    userId: req.userId,
    id: params.id,
    name: body.name,
    description: body.description ?? null,
    permissions: body.permissions,
    isActive: body.isActive,
  });
  sendSuccess(res, data);
};

export const deleteJobRoleController: RequestHandler = async (req, res) => {
  const params = req.params as z.infer<typeof departmentIdParamsSchema>;
  const data = await deleteJobRoleService(req.organizationId!, req.userId, params.id);
  sendSuccess(res, data);
};

export const updateMemberProfileController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof memberProfileBodySchema>;
  const params = req.params as z.infer<typeof memberProfileParamsSchema>;
  const data = await updateMemberProfileService({
    organizationId: req.organizationId!,
    userId: req.userId,
    memberId: params.memberId,
    avatarUrl: body.avatarUrl,
    memberCode: body.memberCode,
    employeeCode: body.employeeCode,
    jobTitle: body.jobTitle,
    phone: body.phone,
    address: body.address,
    status: body.status,
    departmentId: body.departmentId,
    jobRoleId: body.jobRoleId,
    joinedAt: body.joinedAt,
  });
  sendSuccess(res, data);
};

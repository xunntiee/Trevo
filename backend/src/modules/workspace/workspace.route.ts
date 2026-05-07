import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  createDepartmentController,
  createJobRoleController,
  deleteDepartmentController,
  deleteJobRoleController,
  listDepartmentsController,
  listJobRolesController,
  listWorkspaceMembersController,
  updateDepartmentController,
  updateJobRoleController,
  updateMemberProfileController,
} from "./workspace.controller";
import {
  createDepartmentBodySchema,
  createJobRoleBodySchema,
  departmentIdParamsSchema,
  memberProfileBodySchema,
  memberProfileParamsSchema,
  updateDepartmentBodySchema,
  updateJobRoleBodySchema,
} from "./workspace.validation";

const workspaceRouter = Router();

workspaceRouter.get(
  "/members",
  authorize("workspace", "view"),
  asyncHandler(listWorkspaceMembersController)
);
workspaceRouter.get(
  "/departments",
  authorize("workspace", "view"),
  asyncHandler(listDepartmentsController)
);
workspaceRouter.post(
  "/departments",
  authorize("workspace", "create"),
  validateRequest({ body: createDepartmentBodySchema }),
  asyncHandler(createDepartmentController)
);
workspaceRouter.patch(
  "/departments/:id",
  authorize("workspace", "update"),
  validateRequest({ params: departmentIdParamsSchema, body: updateDepartmentBodySchema }),
  asyncHandler(updateDepartmentController)
);
workspaceRouter.delete(
  "/departments/:id",
  authorize("workspace", "delete"),
  validateRequest({ params: departmentIdParamsSchema }),
  asyncHandler(deleteDepartmentController)
);
workspaceRouter.get(
  "/job-roles",
  authorize("workspace", "view"),
  asyncHandler(listJobRolesController)
);
workspaceRouter.post(
  "/job-roles",
  authorize("workspace", "create"),
  validateRequest({ body: createJobRoleBodySchema }),
  asyncHandler(createJobRoleController)
);
workspaceRouter.patch(
  "/job-roles/:id",
  authorize("workspace", "update"),
  validateRequest({ params: departmentIdParamsSchema, body: updateJobRoleBodySchema }),
  asyncHandler(updateJobRoleController)
);
workspaceRouter.delete(
  "/job-roles/:id",
  authorize("workspace", "delete"),
  validateRequest({ params: departmentIdParamsSchema }),
  asyncHandler(deleteJobRoleController)
);
workspaceRouter.patch(
  "/members/:memberId/profile",
  authorize("workspace", "update"),
  validateRequest({ params: memberProfileParamsSchema, body: memberProfileBodySchema }),
  asyncHandler(updateMemberProfileController)
);

export default workspaceRouter;

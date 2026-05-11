import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  createDepartmentController,
  createJobRoleController,
  deleteDepartmentController,
  deleteJobRoleController,
  getWorkspaceAccessController,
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

workspaceRouter.get("/access", asyncHandler(getWorkspaceAccessController));
workspaceRouter.get(
  "/members",
  authorize("member", "view"),
  asyncHandler(listWorkspaceMembersController)
);
workspaceRouter.get(
  "/departments",
  authorize("department", "view"),
  asyncHandler(listDepartmentsController)
);
workspaceRouter.post(
  "/departments",
  authorize("department", "create"),
  validateRequest({ body: createDepartmentBodySchema }),
  asyncHandler(createDepartmentController)
);
workspaceRouter.patch(
  "/departments/:id",
  authorize("department", "update"),
  validateRequest({ params: departmentIdParamsSchema, body: updateDepartmentBodySchema }),
  asyncHandler(updateDepartmentController)
);
workspaceRouter.delete(
  "/departments/:id",
  authorize("department", "delete"),
  validateRequest({ params: departmentIdParamsSchema }),
  asyncHandler(deleteDepartmentController)
);
workspaceRouter.get(
  "/job-roles",
  authorize("jobRole", "view"),
  asyncHandler(listJobRolesController)
);
workspaceRouter.post(
  "/job-roles",
  authorize("jobRole", "create"),
  validateRequest({ body: createJobRoleBodySchema }),
  asyncHandler(createJobRoleController)
);
workspaceRouter.patch(
  "/job-roles/:id",
  authorize("jobRole", "update"),
  validateRequest({ params: departmentIdParamsSchema, body: updateJobRoleBodySchema }),
  asyncHandler(updateJobRoleController)
);
workspaceRouter.delete(
  "/job-roles/:id",
  authorize("jobRole", "delete"),
  validateRequest({ params: departmentIdParamsSchema }),
  asyncHandler(deleteJobRoleController)
);
workspaceRouter.patch(
  "/members/:memberId/profile",
  authorize("member", "update"),
  validateRequest({ params: memberProfileParamsSchema, body: memberProfileBodySchema }),
  asyncHandler(updateMemberProfileController)
);

export default workspaceRouter;

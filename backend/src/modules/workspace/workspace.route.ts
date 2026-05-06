import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import { listWorkspaceMembersController } from "./workspace.controller";

const workspaceRouter = Router();

workspaceRouter.get(
  "/members",
  authorize("workspace", "view"),
  asyncHandler(listWorkspaceMembersController)
);

export default workspaceRouter;

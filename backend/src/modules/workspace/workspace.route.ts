import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { listWorkspaceMembersController } from "./workspace.controller";

const workspaceRouter = Router();

workspaceRouter.get("/members", asyncHandler(listWorkspaceMembersController));

export default workspaceRouter;

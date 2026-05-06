import type { RequestHandler } from "express";
import { sendSuccess } from "../../lib/api-response";
import { listWorkspaceMembersService } from "./workspace.service";

export const listWorkspaceMembersController: RequestHandler = async (req, res) => {
  const data = await listWorkspaceMembersService(req.organizationId!, req.userId);
  sendSuccess(res, data);
};

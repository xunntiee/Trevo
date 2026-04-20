import type { RequestHandler } from "express";
import { HttpError } from "../lib/http-error";

export const requireOrgContextMiddleware: RequestHandler = (req, _res, next) => {
  const orgIdHeader = req.header("x-organization-id");
  const userIdHeader = req.header("x-user-id");

  if (!orgIdHeader || orgIdHeader.trim().length === 0) {
    throw new HttpError(
      400,
      "Missing organization context. Pass header x-organization-id."
    );
  }

  req.organizationId = orgIdHeader.trim();
  req.userId = userIdHeader?.trim();
  next();
};

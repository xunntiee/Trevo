import type { RequestHandler } from "express";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { member } from "../db/schema";
import { HttpError } from "../lib/http-error";

export const requireOrgContextMiddleware: RequestHandler = async (
  req,
  _res,
  next
) => {
  try {
    const orgIdHeader = req.header("x-organization-id");

    if (!orgIdHeader || orgIdHeader.trim().length === 0) {
      throw new HttpError(
        400,
        "Missing organization context. Pass header x-organization-id."
      );
    }

    if (!req.userId) {
      throw new HttpError(401, "Authentication required");
    }

    const organizationId = orgIdHeader.trim();

    // Defense-in-depth: confirm the session user actually belongs to the org
    // they claim via x-organization-id, instead of trusting the header.
    const membership = await db.query.member.findFirst({
      where: and(
        eq(member.organizationId, organizationId),
        eq(member.userId, req.userId)
      ),
      columns: { id: true },
    });

    if (!membership) {
      throw new HttpError(403, "User is not a member of this organization");
    }

    req.organizationId = organizationId;
    next();
  } catch (error) {
    next(error);
  }
};

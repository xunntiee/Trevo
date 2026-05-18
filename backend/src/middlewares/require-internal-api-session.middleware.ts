import type { RequestHandler } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth";
import { HttpError } from "../lib/http-error";

export const requireInternalApiSessionMiddleware: RequestHandler = async (
  req,
  _res,
  next
) => {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
      query: {
        disableRefresh: true,
      },
    });

    if (!session?.user?.id) {
      throw new HttpError(401, "Authentication required");
    }

    req.userId = session.user.id;
    next();
  } catch (error) {
    next(error);
  }
};

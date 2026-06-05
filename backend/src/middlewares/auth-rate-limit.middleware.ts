import type { RequestHandler } from "express";
import { env } from "../config/env";
import { HttpError } from "../lib/http-error";
import { incrementAuthRateLimitCounter } from "../lib/external-rate-limit-store";
import { logger } from "../lib/logger";

const RATE_LIMIT_WINDOW_MS = env.AUTH_RATE_LIMIT_WINDOW_MINUTES * 60 * 1000;
const RATE_LIMIT_MAX = env.AUTH_RATE_LIMIT_MAX;
const SKIPPED_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function normalizeAuthIdentity(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function buildAuthRateLimitKey(req: Parameters<RequestHandler>[0]) {
  const email = normalizeAuthIdentity(req.body?.email);
  const phoneNumber = normalizeAuthIdentity(req.body?.phoneNumber);
  const identity = email || phoneNumber || "anonymous";
  return `${req.ip}:${req.path}:${identity}`;
}

async function applyAuthRateLimit(
  req: Parameters<RequestHandler>[0],
  res: Parameters<RequestHandler>[1],
) {
  if (SKIPPED_METHODS.has(req.method.toUpperCase())) {
    return;
  }

  const key = buildAuthRateLimitKey(req);

  try {
    const { count, retryAfterSeconds } = await incrementAuthRateLimitCounter(
      key,
      RATE_LIMIT_WINDOW_MS,
    );

    res.setHeader("X-RateLimit-Limit", RATE_LIMIT_MAX.toString());
    res.setHeader("X-RateLimit-Remaining", Math.max(RATE_LIMIT_MAX - count, 0).toString());

    if (count > RATE_LIMIT_MAX) {
      res.setHeader("Retry-After", retryAfterSeconds.toString());
      throw new HttpError(
        429,
        "Quá nhiều yêu cầu xác thực. Vui lòng thử lại sau ít phút.",
        { retryAfterSeconds },
      );
    }
  } catch (error) {
    if (error instanceof HttpError) {
      throw error;
    }

    logger.error("Auth rate-limit store unavailable", {
      path: req.path,
      method: req.method,
      message: error instanceof Error ? error.message : String(error),
    });
    throw new HttpError(503, "Rate limit store unavailable");
  }
}

export const authRateLimitMiddleware: RequestHandler = (req, res, next) => {
  void applyAuthRateLimit(req, res)
    .then(() => next())
    .catch(next);
};

import type { RequestHandler } from "express";
import { env } from "../config/env";
import { HttpError } from "../lib/http-error";
import { incrementExternalRateLimitCounter } from "../lib/external-rate-limit-store";
import { logger } from "../lib/logger";

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = env.EXTERNAL_API_RATE_LIMIT;

async function applyExternalRateLimit(req: Parameters<RequestHandler>[0], res: Parameters<RequestHandler>[1]) {
  const keyId = req.apiKeyId;
  if (!keyId) {
    throw new HttpError(500, "Missing API key context");
  }

  try {
    const { count, retryAfterSeconds } = await incrementExternalRateLimitCounter(
      keyId,
      RATE_LIMIT_WINDOW_MS,
    );

    res.setHeader("X-RateLimit-Limit", RATE_LIMIT_MAX.toString());
    res.setHeader(
      "X-RateLimit-Remaining",
      Math.max(RATE_LIMIT_MAX - count, 0).toString(),
    );

    if (count > RATE_LIMIT_MAX) {
      res.setHeader("Retry-After", retryAfterSeconds.toString());
      throw new HttpError(429, "Rate limit exceeded for this API key", {
        retryAfterSeconds,
      });
    }
  } catch (error) {
    if (error instanceof HttpError) {
      throw error;
    }

    logger.error("External API rate-limit store unavailable", {
      path: req.path,
      apiKeyId: keyId,
      message: error instanceof Error ? error.message : String(error),
    });
    throw new HttpError(503, "Rate limit store unavailable");
  }
}

export const externalRateLimitMiddleware: RequestHandler = (req, res, next) => {
  void applyExternalRateLimit(req, res)
    .then(() => next())
    .catch(next);
};

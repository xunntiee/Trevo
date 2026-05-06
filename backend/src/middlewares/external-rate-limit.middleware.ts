import type { RequestHandler } from "express";
import { HttpError } from "../lib/http-error";

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = Number.parseInt(process.env.EXTERNAL_API_RATE_LIMIT ?? "120", 10);

type WindowCounter = {
  windowStart: number;
  count: number;
};

const counters = new Map<string, WindowCounter>();

export const externalRateLimitMiddleware: RequestHandler = (req, res, next) => {
  const keyId = req.apiKeyId;
  if (!keyId) {
    throw new HttpError(500, "Missing API key context");
  }

  const now = Date.now();
  const current = counters.get(keyId);
  if (!current || now - current.windowStart >= RATE_LIMIT_WINDOW_MS) {
    counters.set(keyId, { windowStart: now, count: 1 });
    res.setHeader("X-RateLimit-Limit", RATE_LIMIT_MAX.toString());
    res.setHeader("X-RateLimit-Remaining", Math.max(RATE_LIMIT_MAX - 1, 0).toString());
    next();
    return;
  }

  if (current.count >= RATE_LIMIT_MAX) {
    const retryAfterSeconds = Math.ceil(
      (current.windowStart + RATE_LIMIT_WINDOW_MS - now) / 1000
    );
    res.setHeader("Retry-After", retryAfterSeconds.toString());
    throw new HttpError(429, "Rate limit exceeded for this API key", {
      retryAfterSeconds,
    });
  }

  current.count += 1;
  counters.set(keyId, current);
  res.setHeader("X-RateLimit-Limit", RATE_LIMIT_MAX.toString());
  res.setHeader(
    "X-RateLimit-Remaining",
    Math.max(RATE_LIMIT_MAX - current.count, 0).toString()
  );
  next();
};

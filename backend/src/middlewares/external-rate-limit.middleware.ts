import type { RequestHandler } from "express";
import { HttpError } from "../lib/http-error";

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = Number.parseInt(process.env.EXTERNAL_API_RATE_LIMIT ?? "120", 10);

type WindowCounter = {
  windowStart: number;
  count: number;
};

const counters = new Map<string, WindowCounter>();

export const externalRateLimitMiddleware: RequestHandler = (req, _res, next) => {
  const keyId = req.apiKeyId;
  if (!keyId) {
    throw new HttpError(500, "Missing API key context");
  }

  const now = Date.now();
  const current = counters.get(keyId);
  if (!current || now - current.windowStart >= RATE_LIMIT_WINDOW_MS) {
    counters.set(keyId, { windowStart: now, count: 1 });
    next();
    return;
  }

  if (current.count >= RATE_LIMIT_MAX) {
    throw new HttpError(429, "Rate limit exceeded for this API key");
  }

  current.count += 1;
  counters.set(keyId, current);
  next();
};


import type { RequestHandler } from "express";
import { logger } from "../lib/logger";

// Skip health probes from the access log — they create noise.
const SKIP_LOG_PATHS = new Set(["/health", "/health/live", "/health/ready", "/ping"]);

export const requestLoggerMiddleware: RequestHandler = (req, res, next) => {
  const startedAt = Date.now();

  res.on("finish", () => {
    if (SKIP_LOG_PATHS.has(req.path)) {
      return;
    }

    const elapsedMs = Date.now() - startedAt;
    const meta = {
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: elapsedMs,
      requestId: req.requestId ?? null,
    };

    if (res.statusCode >= 500) {
      logger.error("HTTP request", meta);
    } else if (res.statusCode >= 400) {
      logger.warn("HTTP request", meta);
    } else {
      logger.info("HTTP request", meta);
    }
  });

  next();
};

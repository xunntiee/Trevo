import type { ErrorRequestHandler } from "express";
import { captureUnhandledError } from "../lib/error-tracking";
import { HttpError } from "../lib/http-error";
import { logger } from "../lib/logger";

export const errorMiddleware: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof HttpError) {
    // Expected business errors — log at warn level without stack
    logger.warn("Handled HTTP error", {
      code: err.code,
      statusCode: err.statusCode,
      requestId: req.requestId,
      path: req.path,
      method: req.method,
    });

    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
        requestId: req.requestId,
      },
    });
    return;
  }

  // Unexpected errors — log without leaking sensitive data
  logger.error("Unhandled error", {
    requestId: req.requestId,
    path: req.path,
    method: req.method,
    code: (err as { code?: string })?.code ?? "UNKNOWN",
    message: err instanceof Error ? err.message : String(err),
    // Stack is logged in development only via the development format
    ...(process.env.NODE_ENV !== "production" && err instanceof Error
      ? { stack: err.stack }
      : {}),
  });
  captureUnhandledError(err, req);

  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "Unexpected server error",
      requestId: req.requestId,
    },
  });
};

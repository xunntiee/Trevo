import type { ErrorRequestHandler } from "express";
import { HttpError } from "../lib/http-error";

export const errorMiddleware: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: "APPLICATION_ERROR",
        message: err.message,
        details: err.details,
        requestId: req.requestId,
      },
    });
    return;
  }

  console.error("Unhandled error", err);
  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "Unexpected server error",
      requestId: req.requestId,
    },
  });
};

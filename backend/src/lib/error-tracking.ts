import * as Sentry from "@sentry/node";
import type { Request } from "express";
import { env } from "../config/env";
import { logger } from "./logger";

let initialized = false;

export function isErrorTrackingEnabled() {
  return Boolean(env.SENTRY_DSN);
}

export function initializeErrorTracking() {
  if (!isErrorTrackingEnabled() || initialized) {
    return initialized;
  }

  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.SENTRY_ENVIRONMENT || env.NODE_ENV,
    release: env.SENTRY_RELEASE,
    tracesSampleRate: env.SENTRY_TRACES_SAMPLE_RATE,
    sendDefaultPii: false,
  });

  initialized = true;

  logger.info("Error tracking enabled", {
    provider: "sentry",
    environment: env.SENTRY_ENVIRONMENT || env.NODE_ENV,
    release: env.SENTRY_RELEASE,
    tracesSampleRate: env.SENTRY_TRACES_SAMPLE_RATE,
  });

  return initialized;
}

export function captureUnhandledError(error: unknown, request?: Request) {
  if (!initialized) {
    return;
  }

  Sentry.withScope((scope) => {
    if (request) {
      scope.setTag("request_id", request.requestId || "unknown");
      scope.setTag("http_method", request.method);
      scope.setTag("path", request.path);
      scope.setContext("request", {
        requestId: request.requestId,
        method: request.method,
        path: request.path,
        organizationId: request.organizationId,
        apiKeyId: request.apiKeyId,
        userId: request.userId,
      });
    }

    if (error instanceof Error) {
      Sentry.captureException(error);
      return;
    }

    Sentry.captureMessage(String(error), "error");
  });
}

export function captureOperationalAlert(
  message: string,
  context?: Record<string, unknown>,
  level: "info" | "warning" | "error" | "fatal" = "error",
) {
  if (!initialized) {
    return;
  }

  Sentry.withScope((scope) => {
    if (context) {
      scope.setContext("operational_alert", context);
    }
    Sentry.captureMessage(message, level);
  });
}

export async function flushErrorTracking(timeoutMs = 2_000) {
  if (!initialized) {
    return;
  }

  await Sentry.flush(timeoutMs);
}

import { env } from "./config/env";
import { app } from "./app";
import { closeCacheConnection } from "./lib/cache";
import {
  captureUnhandledError,
  flushErrorTracking,
  initializeErrorTracking,
} from "./lib/error-tracking";
import { closeExternalRateLimitStore } from "./lib/external-rate-limit-store";
import { logger } from "./lib/logger";
import {
  startPaymentEventDeadLetterMonitor,
  stopPaymentEventDeadLetterMonitor,
} from "./lib/payment-events-monitor";
import { isQueueEnabled } from "./lib/queue";
import { startBackgroundWorkers, stopBackgroundWorkers } from "./jobs/worker";
import { startPublicOrderCleanupJob } from "./modules/public-order/public-order.cleanup";

const port = env.PORT;

initializeErrorTracking();

const server = app.listen(port, () => {
  logger.info("Server started", {
    port,
    nodeEnv: env.NODE_ENV,
    baseUrl: env.APP_BASE_URL,
  });
});

if (isQueueEnabled()) {
  void startBackgroundWorkers().catch((error) => {
    logger.error("Failed to start BullMQ background workers", {
      message: error instanceof Error ? error.message : String(error),
    });
    startPublicOrderCleanupJob();
  });
} else {
  startPublicOrderCleanupJob();
}

startPaymentEventDeadLetterMonitor();

// Graceful shutdown for Docker/Kubernetes
function shutdown(signal: string) {
  logger.info("Shutdown signal received", { signal });
  server.close(async (err) => {
    if (err) {
      logger.error("Error closing HTTP server", { message: err.message });
      process.exit(1);
    }
    await stopBackgroundWorkers();
    stopPaymentEventDeadLetterMonitor();
    await closeCacheConnection();
    await closeExternalRateLimitStore();
    await flushErrorTracking();
    process.exit(0);
  });

  // Force-exit if graceful shutdown takes too long
  setTimeout(() => {
    logger.warn("Forced shutdown after timeout");
    process.exit(1);
  }, 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled promise rejection", {
    message: reason instanceof Error ? reason.message : String(reason),
  });
  captureUnhandledError(reason);
});
process.on("uncaughtException", (error) => {
  logger.error("Uncaught exception", {
    message: error.message,
    ...(process.env.NODE_ENV !== "production" ? { stack: error.stack } : {}),
  });
  captureUnhandledError(error);
});

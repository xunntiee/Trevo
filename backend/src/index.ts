import { env } from "./config/env";
import { app } from "./app";
import { closeCacheConnection } from "./lib/cache";
import { logger } from "./lib/logger";
import { startPublicOrderCleanupJob } from "./modules/public-order/public-order.cleanup";

const port = env.PORT;

const server = app.listen(port, () => {
  logger.info("Server started", {
    port,
    nodeEnv: env.NODE_ENV,
    baseUrl: env.APP_BASE_URL,
  });
});

startPublicOrderCleanupJob();

// Graceful shutdown for Docker/Kubernetes
function shutdown(signal: string) {
  logger.info("Shutdown signal received", { signal });
  server.close(async (err) => {
    if (err) {
      logger.error("Error closing HTTP server", { message: err.message });
      process.exit(1);
    }
    await closeCacheConnection();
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

import { env } from "../../config/env";
import { logger } from "../../lib/logger";
import { expireStalePublicOrdersService } from "./public-order.service";

let publicOrderCleanupTimer: NodeJS.Timeout | null = null;

export function startPublicOrderCleanupJob() {
  if (publicOrderCleanupTimer || env.PUBLIC_ORDER_CLEANUP_INTERVAL_SECONDS === 0) {
    return;
  }

  const runCleanup = async () => {
    try {
      const result = await expireStalePublicOrdersService();
      if (result.expiredOrderCount > 0 || result.failedPaymentTransactionCount > 0) {
        logger.info("public-order-cleanup ran", {
          expiredOrders: result.expiredOrderCount,
          failedPaymentTx: result.failedPaymentTransactionCount,
          cutoff: result.cutoff,
        });
      }
    } catch (error) {
      logger.error("public-order-cleanup failed", {
        message: error instanceof Error ? error.message : String(error),
      });
    }
  };

  void runCleanup();
  publicOrderCleanupTimer = setInterval(
    () => void runCleanup(),
    env.PUBLIC_ORDER_CLEANUP_INTERVAL_SECONDS * 1000,
  );
  publicOrderCleanupTimer.unref?.();
}

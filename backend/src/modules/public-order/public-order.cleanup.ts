import { env } from "../../config/env";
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
        console.log(
          `[public-order-cleanup] expiredOrders=${result.expiredOrderCount} failedPaymentTx=${result.failedPaymentTransactionCount} cutoff=${result.cutoff}`
        );
      }
    } catch (error) {
      console.error("[public-order-cleanup] failed", error);
    }
  };

  void runCleanup();
  publicOrderCleanupTimer = setInterval(
    () => void runCleanup(),
    env.PUBLIC_ORDER_CLEANUP_INTERVAL_SECONDS * 1000
  );
  publicOrderCleanupTimer.unref?.();
}

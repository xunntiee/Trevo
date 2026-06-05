import { and, eq, gte, gt } from "drizzle-orm";
import { db } from "../db";
import { paymentEvents } from "../db/schema";
import { captureOperationalAlert } from "./error-tracking";
import { logger } from "./logger";

const DEAD_LETTER_ALERT_INTERVAL_MS = 5 * 60 * 1000;
const DEAD_LETTER_ALERT_WINDOW_MS = 60 * 60 * 1000;

let paymentEventsMonitorTimer: NodeJS.Timeout | null = null;
const alertedEventIds = new Set<string>();

async function scanFailedPaymentEvents() {
  const cutoff = new Date(Date.now() - DEAD_LETTER_ALERT_WINDOW_MS);
  const failedEvents = await db.query.paymentEvents.findMany({
    where: and(
      eq(paymentEvents.status, "failed"),
      gte(paymentEvents.attempts, 5),
      gt(paymentEvents.createdAt, cutoff),
    ),
    columns: {
      id: true,
      organizationId: true,
      orderId: true,
      attempts: true,
      lastError: true,
      createdAt: true,
    },
    orderBy: (table, { desc }) => [desc(table.createdAt)],
  });

  const newFailedEvents = failedEvents.filter((event) => !alertedEventIds.has(event.id));
  if (newFailedEvents.length === 0) {
    return;
  }

  for (const event of newFailedEvents) {
    alertedEventIds.add(event.id);
  }

  logger.error("Detected failed payment outbox events", {
    count: newFailedEvents.length,
    eventIds: newFailedEvents.map((event) => event.id),
  });

  captureOperationalAlert(
    `Detected ${newFailedEvents.length} failed payment outbox event(s)`,
    {
      count: newFailedEvents.length,
      events: newFailedEvents,
    },
    "fatal",
  );
}

export function startPaymentEventDeadLetterMonitor() {
  if (paymentEventsMonitorTimer) {
    return;
  }

  void scanFailedPaymentEvents().catch((error) => {
    logger.warn("Initial payment event dead-letter scan failed", {
      message: error instanceof Error ? error.message : String(error),
    });
  });

  paymentEventsMonitorTimer = setInterval(() => {
    void scanFailedPaymentEvents().catch((error) => {
      logger.warn("Payment event dead-letter scan failed", {
        message: error instanceof Error ? error.message : String(error),
      });
    });
  }, DEAD_LETTER_ALERT_INTERVAL_MS);
  paymentEventsMonitorTimer.unref();
}

export function stopPaymentEventDeadLetterMonitor() {
  if (!paymentEventsMonitorTimer) {
    return;
  }

  clearInterval(paymentEventsMonitorTimer);
  paymentEventsMonitorTimer = null;
  alertedEventIds.clear();
}

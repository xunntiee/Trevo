import { Worker } from "bullmq";
import { env } from "../config/env";
import { logger } from "../lib/logger";
import {
  CASHFLOW_QUEUE_NAME,
  EMAIL_QUEUE_NAME,
  METRICS_QUEUE_NAME,
  PAYMENT_EVENTS_QUEUE_NAME,
  PUBLIC_ORDER_QUEUE_NAME,
  closeQueueResources,
  createQueueConnection,
  getPublicOrderQueue,
  isQueueEnabled,
} from "../lib/queue";
import { deliverEmailNow, type SendEmailInput } from "../lib/email";
import {
  refreshOrderDailyMetricsTx,
} from "../lib/order-daily-metrics";
import { dailyMetricsRefreshCounter } from "../lib/metrics";
import { processPaymentEvent } from "../lib/payment-events";
import { db } from "../db";
import {
  syncOrdersToIncomesService,
  syncStockInToExpensesService,
} from "../modules/cashflow/cashflow.service";
import { runPublicOrderCleanupJob } from "../modules/public-order/public-order.cleanup";
import { queueJobNames, type RefreshDailyMetricsJobPayload } from "./client";

const PUBLIC_ORDER_CLEANUP_JOB_NAME = "cleanup-stale-public-orders";
const PUBLIC_ORDER_CLEANUP_JOB_ID = "cleanup-stale-public-orders";

let started = false;
let workers: Worker[] = [];

export function areBackgroundWorkersStarted() {
  return started;
}

function attachWorkerLogging(worker: Worker) {
  worker.on("failed", (job, error) => {
    logger.error("Background job failed", {
      queue: worker.name,
      jobName: job?.name,
      jobId: job?.id,
      message: error.message,
    });
  });
}

export async function startBackgroundWorkers() {
  if (started || !isQueueEnabled()) {
    return;
  }

  const emailWorker = new Worker(
    EMAIL_QUEUE_NAME,
    async (job) => {
      await deliverEmailNow(job.data as SendEmailInput);
    },
    { connection: createQueueConnection() },
  );

  const publicOrderWorker = new Worker(
    PUBLIC_ORDER_QUEUE_NAME,
    async (job) => {
      if (job.name === PUBLIC_ORDER_CLEANUP_JOB_NAME) {
        await runPublicOrderCleanupJob();
      }
    },
    { connection: createQueueConnection() },
  );

  const cashflowWorker = new Worker(
    CASHFLOW_QUEUE_NAME,
    async (job) => {
      const payload = job.data as { organizationId: string; userId?: string };
      if (job.name === queueJobNames.cashflowSyncOrders) {
        await syncOrdersToIncomesService(payload.organizationId, payload.userId);
      }
      if (job.name === queueJobNames.cashflowSyncStock) {
        await syncStockInToExpensesService(payload.organizationId, payload.userId);
      }
    },
    { connection: createQueueConnection() },
  );

  const metricsWorker = new Worker(
    METRICS_QUEUE_NAME,
    async (job) => {
      if (job.name !== queueJobNames.metricsRefreshDaily) return;
      const payload = job.data as RefreshDailyMetricsJobPayload;
      try {
        await refreshOrderDailyMetricsTx(db, {
          organizationId: payload.organizationId,
          date: payload.date,
        });
        dailyMetricsRefreshCounter.inc({ status: "success" });
      } catch (error) {
        dailyMetricsRefreshCounter.inc({ status: "failure" });
        throw error; // để BullMQ retry theo policy
      }
    },
    { connection: createQueueConnection() },
  );

  const paymentEventsWorker = new Worker(
    PAYMENT_EVENTS_QUEUE_NAME,
    async (job) => {
      if (job.name !== queueJobNames.paymentEventProcess) return;
      const { eventId } = job.data as { eventId: string };
      await processPaymentEvent(eventId);
    },
    { connection: createQueueConnection() },
  );

  workers = [
    emailWorker,
    publicOrderWorker,
    cashflowWorker,
    metricsWorker,
    paymentEventsWorker,
  ];
  for (const worker of workers) {
    attachWorkerLogging(worker);
  }

  if (env.PUBLIC_ORDER_CLEANUP_INTERVAL_SECONDS > 0) {
    await getPublicOrderQueue().add(
      PUBLIC_ORDER_CLEANUP_JOB_NAME,
      {},
      {
        jobId: PUBLIC_ORDER_CLEANUP_JOB_ID,
        repeat: { every: env.PUBLIC_ORDER_CLEANUP_INTERVAL_SECONDS * 1000 },
        removeOnComplete: 10,
        removeOnFail: 50,
      },
    );
  }

  started = true;
  logger.info("BullMQ background workers started", {
    queues: [
      EMAIL_QUEUE_NAME,
      PUBLIC_ORDER_QUEUE_NAME,
      CASHFLOW_QUEUE_NAME,
      METRICS_QUEUE_NAME,
      PAYMENT_EVENTS_QUEUE_NAME,
    ],
  });
}

export async function stopBackgroundWorkers() {
  if (!started) {
    return;
  }

  await Promise.allSettled(workers.map((worker) => worker.close()));
  workers = [];
  started = false;
  await closeQueueResources();
}

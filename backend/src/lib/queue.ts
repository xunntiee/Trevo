import { Queue, type ConnectionOptions, type JobsOptions } from "bullmq";
import { env } from "../config/env";

export const EMAIL_QUEUE_NAME = "email";
export const PUBLIC_ORDER_QUEUE_NAME = "public-order";
export const CASHFLOW_QUEUE_NAME = "cashflow";
export const METRICS_QUEUE_NAME = "metrics";
export const PAYMENT_EVENTS_QUEUE_NAME = "payment-events";

const DEFAULT_JOB_OPTIONS: JobsOptions = {
  removeOnComplete: 100,
  removeOnFail: 500,
  attempts: 3,
  backoff: {
    type: "exponential",
    delay: 1_000,
  },
};

let emailQueue: Queue | null = null;
let publicOrderQueue: Queue | null = null;
let cashflowQueue: Queue | null = null;
let metricsQueue: Queue | null = null;
let paymentEventsQueue: Queue | null = null;

export function isQueueEnabled() {
  return Boolean(env.REDIS_URL);
}

export function createQueueConnection(): ConnectionOptions {
  if (!env.REDIS_URL) {
    throw new Error("REDIS_URL is required to use BullMQ");
  }

  const url = new URL(env.REDIS_URL);
  const database = url.pathname.length > 1 ? Number.parseInt(url.pathname.slice(1), 10) : undefined;
  return {
    host: url.hostname,
    port: url.port ? Number.parseInt(url.port, 10) : 6379,
    username: url.username || undefined,
    password: url.password || undefined,
    db: Number.isFinite(database) ? database : undefined,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    tls: url.protocol === "rediss:" ? {} : undefined,
  };
}

function createQueue(name: string) {
  return new Queue(name, {
    connection: createQueueConnection(),
    defaultJobOptions: DEFAULT_JOB_OPTIONS,
  });
}

export function getEmailQueue() {
  if (!emailQueue) {
    emailQueue = createQueue(EMAIL_QUEUE_NAME);
  }
  return emailQueue;
}

export function getPublicOrderQueue() {
  if (!publicOrderQueue) {
    publicOrderQueue = createQueue(PUBLIC_ORDER_QUEUE_NAME);
  }
  return publicOrderQueue;
}

export function getCashflowQueue() {
  if (!cashflowQueue) {
    cashflowQueue = createQueue(CASHFLOW_QUEUE_NAME);
  }
  return cashflowQueue;
}

export function getMetricsQueue() {
  if (!metricsQueue) {
    metricsQueue = createQueue(METRICS_QUEUE_NAME);
  }
  return metricsQueue;
}

export function getPaymentEventsQueue() {
  if (!paymentEventsQueue) {
    paymentEventsQueue = createQueue(PAYMENT_EVENTS_QUEUE_NAME);
  }
  return paymentEventsQueue;
}

export async function closeQueueResources() {
  const queues = [
    emailQueue,
    publicOrderQueue,
    cashflowQueue,
    metricsQueue,
    paymentEventsQueue,
  ].filter((queue): queue is Queue => queue !== null);

  await Promise.allSettled(queues.map((queue) => queue.close()));
  emailQueue = null;
  publicOrderQueue = null;
  cashflowQueue = null;
  metricsQueue = null;
  paymentEventsQueue = null;
}

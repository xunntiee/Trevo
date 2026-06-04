import type { SendEmailInput } from "../lib/email";
import {
  getCashflowQueue,
  getEmailQueue,
  getMetricsQueue,
  getPaymentEventsQueue,
  isQueueEnabled,
} from "../lib/queue";

const EMAIL_JOB_NAME = "send-email";
const CASHFLOW_SYNC_ORDERS_JOB_NAME = "sync-orders-to-incomes";
const CASHFLOW_SYNC_STOCK_JOB_NAME = "sync-stock-in-to-expenses";
const METRICS_REFRESH_DAILY_JOB_NAME = "refresh-order-daily-metrics";
const PAYMENT_EVENT_PROCESS_JOB_NAME = "process-payment-event";

type CashflowSyncJobPayload = {
  organizationId: string;
  userId?: string;
};

export type RefreshDailyMetricsJobPayload = {
  organizationId: string;
  // ISO date string YYYY-MM-DD (business timezone). Job worker uses this verbatim.
  date: string;
};

export async function enqueueEmailJob(input: SendEmailInput) {
  if (!isQueueEnabled()) {
    return false;
  }

  await getEmailQueue().add(EMAIL_JOB_NAME, input);
  return true;
}

export async function enqueueSyncOrdersToIncomesJob(input: CashflowSyncJobPayload) {
  if (!isQueueEnabled()) {
    return false;
  }

  await getCashflowQueue().add(CASHFLOW_SYNC_ORDERS_JOB_NAME, input);
  return true;
}

export async function enqueueSyncStockInToExpensesJob(input: CashflowSyncJobPayload) {
  if (!isQueueEnabled()) {
    return false;
  }

  await getCashflowQueue().add(CASHFLOW_SYNC_STOCK_JOB_NAME, input);
  return true;
}

/**
 * Refresh order_daily_metrics cho 1 ngày. Dedup theo (org, date) trong vòng 60s
 * để khi POS bùng nổ 50 đơn cùng ngày, chỉ chạy refresh 1 lần.
 */
export async function enqueueRefreshDailyMetricsJob(
  input: RefreshDailyMetricsJobPayload
) {
  if (!isQueueEnabled()) {
    return false;
  }

  await getMetricsQueue().add(METRICS_REFRESH_DAILY_JOB_NAME, input, {
    jobId: `refresh:${input.organizationId}:${input.date}`,
    // Nếu cùng jobId đã có trong queue waiting/active → bỏ qua. Khi job xong,
    // job mới enqueue sẽ tạo lại OK (BullMQ xoá completed/failed sau TTL).
  });
  return true;
}

/**
 * Enqueue worker để process 1 payment event (outbox row đã được INSERT trong tx
 * commit của confirm payment). Worker sẽ tìm event theo id, execute side effects
 * (income, loyalty), mark processed.
 */
export async function enqueueProcessPaymentEventJob(eventId: string) {
  if (!isQueueEnabled()) {
    return false;
  }

  await getPaymentEventsQueue().add(
    PAYMENT_EVENT_PROCESS_JOB_NAME,
    { eventId },
    { jobId: `payment-event:${eventId}` }
  );
  return true;
}

export const queueJobNames = {
  email: EMAIL_JOB_NAME,
  cashflowSyncOrders: CASHFLOW_SYNC_ORDERS_JOB_NAME,
  cashflowSyncStock: CASHFLOW_SYNC_STOCK_JOB_NAME,
  metricsRefreshDaily: METRICS_REFRESH_DAILY_JOB_NAME,
  paymentEventProcess: PAYMENT_EVENT_PROCESS_JOB_NAME,
} as const;

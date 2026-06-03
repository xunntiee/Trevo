import type { SendEmailInput } from "../lib/email";
import {
  getCashflowQueue,
  getEmailQueue,
  isQueueEnabled,
} from "../lib/queue";

const EMAIL_JOB_NAME = "send-email";
const CASHFLOW_SYNC_ORDERS_JOB_NAME = "sync-orders-to-incomes";
const CASHFLOW_SYNC_STOCK_JOB_NAME = "sync-stock-in-to-expenses";

type CashflowSyncJobPayload = {
  organizationId: string;
  userId?: string;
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

export const queueJobNames = {
  email: EMAIL_JOB_NAME,
  cashflowSyncOrders: CASHFLOW_SYNC_ORDERS_JOB_NAME,
  cashflowSyncStock: CASHFLOW_SYNC_STOCK_JOB_NAME,
} as const;

import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import {
  enqueueSyncOrdersToIncomesJob,
  enqueueSyncStockInToExpensesJob,
} from "../../jobs/client";
import { areBackgroundWorkersStarted } from "../../jobs/worker";
import {
  getCashflowSummaryService,
  listExpensesService,
  listIncomesService,
  syncOrdersToIncomesService,
  syncStockInToExpensesService,
} from "./cashflow.service";
import {
  cashflowSummaryQuerySchema,
  listCashflowQuerySchema,
} from "./cashflow.validation";

export const getCashflowSummaryController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof cashflowSummaryQuerySchema>;
  const from = query.from ? new Date(query.from) : undefined;
  const to = query.to ? new Date(query.to) : undefined;
  const result = await getCashflowSummaryService({
    organizationId: req.organizationId!,
    userId: req.userId,
    from: from && !Number.isNaN(from.getTime()) ? from : undefined,
    to: to && !Number.isNaN(to.getTime()) ? to : undefined,
  });
  sendSuccess(res, result);
};

export const syncOrdersToIncomesController: RequestHandler = async (req, res) => {
  if (areBackgroundWorkersStarted()) {
    const enqueued = await enqueueSyncOrdersToIncomesJob({
      organizationId: req.organizationId!,
      userId: req.userId,
    });
    if (enqueued) {
      sendSuccess(
        res,
        { enqueued: true, syncedCount: 0, message: "Cashflow sync queued" },
        { statusCode: 202 },
      );
      return;
    }
  }

  const result = await syncOrdersToIncomesService(req.organizationId!, req.userId);
  sendSuccess(res, result);
};

export const syncStockInToExpensesController: RequestHandler = async (req, res) => {
  if (areBackgroundWorkersStarted()) {
    const enqueued = await enqueueSyncStockInToExpensesJob({
      organizationId: req.organizationId!,
      userId: req.userId,
    });
    if (enqueued) {
      sendSuccess(
        res,
        { enqueued: true, syncedCount: 0, message: "Stock-in expense sync queued" },
        { statusCode: 202 },
      );
      return;
    }
  }

  const result = await syncStockInToExpensesService(req.organizationId!, req.userId);
  sendSuccess(res, result);
};

export const listIncomesController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof listCashflowQuerySchema>;
  const result = await listIncomesService({
    organizationId: req.organizationId!,
    userId: req.userId,
    page: query.page,
    limit: query.limit,
    search: query.search,
    categoryId: query.categoryId,
    status: query.status,
  });
  sendSuccess(res, result.data, {
    meta: {
      pagination: result.pagination,
    },
  });
};

export const listExpensesController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof listCashflowQuerySchema>;
  const result = await listExpensesService({
    organizationId: req.organizationId!,
    userId: req.userId,
    page: query.page,
    limit: query.limit,
    search: query.search,
    categoryId: query.categoryId,
    status: query.status,
  });
  sendSuccess(res, result.data, {
    meta: {
      pagination: result.pagination,
    },
  });
};

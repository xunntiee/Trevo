import type { RequestHandler } from "express";
import { sendSuccess } from "../../lib/api-response";
import {
  getCashflowSummaryService,
  listExpensesService,
  listIncomesService,
  syncOrdersToIncomesService,
  syncStockInToExpensesService,
} from "./cashflow.service";

export const getCashflowSummaryController: RequestHandler = async (req, res) => {
  const fromRaw = typeof req.query.from === "string" ? req.query.from : undefined;
  const toRaw = typeof req.query.to === "string" ? req.query.to : undefined;
  const from = fromRaw ? new Date(fromRaw) : undefined;
  const to = toRaw ? new Date(toRaw) : undefined;
  const result = await getCashflowSummaryService({
    organizationId: req.organizationId!,
    userId: req.userId,
    from: from && !Number.isNaN(from.getTime()) ? from : undefined,
    to: to && !Number.isNaN(to.getTime()) ? to : undefined,
  });
  sendSuccess(res, result);
};

export const syncOrdersToIncomesController: RequestHandler = async (req, res) => {
  const result = await syncOrdersToIncomesService(req.organizationId!, req.userId);
  sendSuccess(res, result);
};

export const syncStockInToExpensesController: RequestHandler = async (req, res) => {
  const result = await syncStockInToExpensesService(req.organizationId!, req.userId);
  sendSuccess(res, result);
};

export const listIncomesController: RequestHandler = async (req, res) => {
  const page =
    typeof req.query.page === "string" ? Number.parseInt(req.query.page, 10) : 1;
  const limit =
    typeof req.query.limit === "string" ? Number.parseInt(req.query.limit, 10) : 20;
  const result = await listIncomesService({
    organizationId: req.organizationId!,
    userId: req.userId,
    page,
    limit,
  });
  sendSuccess(res, result.data, {
    meta: {
      pagination: result.pagination,
    },
  });
};

export const listExpensesController: RequestHandler = async (req, res) => {
  const page =
    typeof req.query.page === "string" ? Number.parseInt(req.query.page, 10) : 1;
  const limit =
    typeof req.query.limit === "string" ? Number.parseInt(req.query.limit, 10) : 20;
  const result = await listExpensesService({
    organizationId: req.organizationId!,
    userId: req.userId,
    page,
    limit,
  });
  sendSuccess(res, result.data, {
    meta: {
      pagination: result.pagination,
    },
  });
};

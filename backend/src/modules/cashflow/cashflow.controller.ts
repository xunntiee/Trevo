import type { RequestHandler } from "express";
import {
  getCashflowSummaryService,
  syncOrdersToIncomesService,
  syncStockInToExpensesService,
} from "./cashflow.service";

export const getCashflowSummaryController: RequestHandler = async (req, res) => {
  const result = await getCashflowSummaryService(req.organizationId!);
  res.json(result);
};

export const syncOrdersToIncomesController: RequestHandler = async (req, res) => {
  const result = await syncOrdersToIncomesService(req.organizationId!, req.userId);
  res.json(result);
};

export const syncStockInToExpensesController: RequestHandler = async (req, res) => {
  const result = await syncStockInToExpensesService(req.organizationId!, req.userId);
  res.json(result);
};

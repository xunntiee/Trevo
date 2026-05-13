import type { RequestHandler } from "express";
import { sendSuccess } from "../../lib/api-response";
import {
  getDashboardChartService,
  getDashboardStockRiskService,
  getDashboardSummaryService,
  getDashboardTopCustomersService,
  getDashboardTopProductsService,
} from "./dashboard.service";

function parseOptionalDate(raw: unknown): Date | undefined {
  if (typeof raw !== "string") return undefined;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export const getDashboardSummaryController: RequestHandler = async (
  req,
  res
) => {
  const from = parseOptionalDate(req.query.from);
  const to = parseOptionalDate(req.query.to);
  const previousFrom = parseOptionalDate(req.query.previousFrom);
  const previousTo = parseOptionalDate(req.query.previousTo);

  const result = await getDashboardSummaryService({
    organizationId: req.organizationId!,
    userId: req.userId,
    from,
    to,
    previousFrom,
    previousTo,
  });
  sendSuccess(res, result);
};

export const getDashboardTopCustomersController: RequestHandler = async (
  req,
  res
) => {
  const from = parseOptionalDate(req.query.from);
  const to = parseOptionalDate(req.query.to);

  const result = await getDashboardTopCustomersService({
    organizationId: req.organizationId!,
    userId: req.userId,
    from,
    to,
  });
  sendSuccess(res, result);
};

export const getDashboardTopProductsController: RequestHandler = async (
  req,
  res
) => {
  const from = parseOptionalDate(req.query.from);
  const to = parseOptionalDate(req.query.to);

  const result = await getDashboardTopProductsService({
    organizationId: req.organizationId!,
    userId: req.userId,
    from,
    to,
  });
  sendSuccess(res, result);
};

export const getDashboardChartController: RequestHandler = async (
  req,
  res
) => {
  const from = parseOptionalDate(req.query.from);
  const to = parseOptionalDate(req.query.to);

  const result = await getDashboardChartService({
    organizationId: req.organizationId!,
    userId: req.userId,
    from,
    to,
  });
  sendSuccess(res, result);
};

export const getDashboardStockRiskController: RequestHandler = async (
  req,
  res
) => {
  const result = await getDashboardStockRiskService({
    organizationId: req.organizationId!,
    userId: req.userId,
  });
  sendSuccess(res, result);
};

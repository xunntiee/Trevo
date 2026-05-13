import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  getCashflowSummaryController,
  listExpensesController,
  listIncomesController,
  syncOrdersToIncomesController,
  syncStockInToExpensesController,
} from "./cashflow.controller";
import {
  cashflowSummaryQuerySchema,
  listCashflowQuerySchema,
} from "./cashflow.validation";

const cashflowRouter = Router();

cashflowRouter.get(
  "/summary",
  authorize("cashflow", "view"),
  validateRequest({ query: cashflowSummaryQuerySchema }),
  asyncHandler(getCashflowSummaryController)
);
cashflowRouter.get(
  "/incomes",
  authorize("cashflow", "view"),
  validateRequest({ query: listCashflowQuerySchema }),
  asyncHandler(listIncomesController)
);
cashflowRouter.get(
  "/expenses",
  authorize("cashflow", "view"),
  validateRequest({ query: listCashflowQuerySchema }),
  asyncHandler(listExpensesController)
);
cashflowRouter.post(
  "/sync/orders-to-incomes",
  authorize("cashflow", "update"),
  asyncHandler(syncOrdersToIncomesController)
);
cashflowRouter.post(
  "/sync/stock-in-to-expenses",
  authorize("cashflow", "update"),
  asyncHandler(syncStockInToExpensesController)
);

export default cashflowRouter;

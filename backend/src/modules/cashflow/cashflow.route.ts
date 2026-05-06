import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import {
  getCashflowSummaryController,
  listExpensesController,
  listIncomesController,
  syncOrdersToIncomesController,
  syncStockInToExpensesController,
} from "./cashflow.controller";

const cashflowRouter = Router();

cashflowRouter.get(
  "/summary",
  authorize("cashflow", "view"),
  asyncHandler(getCashflowSummaryController)
);
cashflowRouter.get(
  "/incomes",
  authorize("cashflow", "view"),
  asyncHandler(listIncomesController)
);
cashflowRouter.get(
  "/expenses",
  authorize("cashflow", "view"),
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

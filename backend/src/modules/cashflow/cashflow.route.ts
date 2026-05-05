import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import {
  getCashflowSummaryController,
  listExpensesController,
  listIncomesController,
  syncOrdersToIncomesController,
  syncStockInToExpensesController,
} from "./cashflow.controller";

const cashflowRouter = Router();

cashflowRouter.get("/summary", asyncHandler(getCashflowSummaryController));
cashflowRouter.get("/incomes", asyncHandler(listIncomesController));
cashflowRouter.get("/expenses", asyncHandler(listExpensesController));
cashflowRouter.post(
  "/sync/orders-to-incomes",
  asyncHandler(syncOrdersToIncomesController)
);
cashflowRouter.post(
  "/sync/stock-in-to-expenses",
  asyncHandler(syncStockInToExpensesController)
);

export default cashflowRouter;

import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  getDashboardChartController,
  getDashboardStockRiskController,
  getDashboardSummaryController,
  getDashboardTopCustomersController,
  getDashboardTopProductsController,
} from "./dashboard.controller";
import {
  dashboardRangeQuerySchema,
  dashboardSummaryQuerySchema,
} from "./dashboard.validation";

const dashboardRouter = Router();

dashboardRouter.get(
  "/summary",
  authorize("order", "view"),
  validateRequest({ query: dashboardSummaryQuerySchema }),
  asyncHandler(getDashboardSummaryController)
);

dashboardRouter.get(
  "/top-customers",
  authorize("customer", "view"),
  validateRequest({ query: dashboardRangeQuerySchema }),
  asyncHandler(getDashboardTopCustomersController)
);

dashboardRouter.get(
  "/top-products",
  authorize("product", "view"),
  validateRequest({ query: dashboardRangeQuerySchema }),
  asyncHandler(getDashboardTopProductsController)
);

dashboardRouter.get(
  "/chart",
  authorize("order", "view"),
  validateRequest({ query: dashboardRangeQuerySchema }),
  asyncHandler(getDashboardChartController)
);

dashboardRouter.get(
  "/stock-risk",
  authorize("stock", "view"),
  asyncHandler(getDashboardStockRiskController)
);

export default dashboardRouter;

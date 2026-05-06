import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  createStockTransactionController,
  getStockQuantitiesController,
  listStockTransactionsController,
} from "./stock.controller";
import {
  createStockTransactionBodySchema,
  listStockTransactionsQuerySchema,
  stockQuantitiesQuerySchema,
} from "./stock.validation";

const stockRouter = Router();

stockRouter.get(
  "/quantities",
  authorize("stock", "view"),
  validateRequest({ query: stockQuantitiesQuerySchema }),
  asyncHandler(getStockQuantitiesController)
);
stockRouter.get(
  "/transactions",
  authorize("stock", "view"),
  validateRequest({ query: listStockTransactionsQuerySchema }),
  asyncHandler(listStockTransactionsController)
);
stockRouter.post(
  "/transactions",
  authorize("stock", "create"),
  validateRequest({ body: createStockTransactionBodySchema }),
  asyncHandler(createStockTransactionController)
);

export default stockRouter;

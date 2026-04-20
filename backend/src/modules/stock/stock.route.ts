import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import {
  createStockTransactionController,
  getStockQuantitiesController,
  listStockTransactionsController,
} from "./stock.controller";

const stockRouter = Router();

stockRouter.get("/quantities", asyncHandler(getStockQuantitiesController));
stockRouter.get("/transactions", asyncHandler(listStockTransactionsController));
stockRouter.post("/transactions", asyncHandler(createStockTransactionController));

export default stockRouter;

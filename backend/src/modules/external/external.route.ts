import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import {
  createExternalOrderController,
  listExternalProductsController,
} from "./external.controller";

const externalRouter = Router();

externalRouter.get("/products", asyncHandler(listExternalProductsController));
externalRouter.post("/orders", asyncHandler(createExternalOrderController));

export default externalRouter;


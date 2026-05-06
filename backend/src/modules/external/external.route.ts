import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  createExternalOrderController,
  listExternalProductsController,
} from "./external.controller";
import {
  createExternalOrderBodySchema,
  listExternalProductsQuerySchema,
} from "./external.validation";

const externalRouter = Router();

externalRouter.get(
  "/products",
  validateRequest({ query: listExternalProductsQuerySchema }),
  asyncHandler(listExternalProductsController)
);
externalRouter.post(
  "/orders",
  validateRequest({ body: createExternalOrderBodySchema }),
  asyncHandler(createExternalOrderController)
);

export default externalRouter;

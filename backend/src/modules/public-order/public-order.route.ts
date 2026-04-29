import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import {
  createPublicOrderController,
  getPublicOrderStatusController,
  listPublicProductsController,
} from "./public-order.controller";

const publicOrderRouter = Router();

publicOrderRouter.get("/:orgSlug/products", asyncHandler(listPublicProductsController));
publicOrderRouter.post("/:orgSlug/orders", asyncHandler(createPublicOrderController));
publicOrderRouter.get(
  "/:orgSlug/orders/:orderId/status",
  asyncHandler(getPublicOrderStatusController)
);

export default publicOrderRouter;


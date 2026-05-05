import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import {
  createPublicOrderController,
  getPublicOrderStatusController,
  initPublicPaymentController,
  listPublicProductsController,
  mockPaymentCallbackController,
} from "./public-order.controller";

const publicOrderRouter = Router();

publicOrderRouter.get("/:orgSlug/products", asyncHandler(listPublicProductsController));
publicOrderRouter.post("/:orgSlug/orders", asyncHandler(createPublicOrderController));
publicOrderRouter.get(
  "/:orgSlug/orders/:orderId/status",
  asyncHandler(getPublicOrderStatusController)
);
publicOrderRouter.post(
  "/:orgSlug/orders/:orderId/payment/init",
  asyncHandler(initPublicPaymentController)
);
publicOrderRouter.post(
  "/payments/mock-callback",
  asyncHandler(mockPaymentCallbackController)
);

export default publicOrderRouter;

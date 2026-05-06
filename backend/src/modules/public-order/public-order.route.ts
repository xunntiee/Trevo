import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  createPublicOrderController,
  getPublicOrderStatusController,
  initPublicPaymentController,
  listPublicProductsController,
  mockPaymentCallbackController,
} from "./public-order.controller";
import {
  createPublicOrderBodySchema,
  mockPaymentCallbackBodySchema,
  orgSlugParamsSchema,
  publicOrderParamsSchema,
} from "./public-order.validation";

const publicOrderRouter = Router();

publicOrderRouter.get(
  "/:orgSlug/products",
  validateRequest({ params: orgSlugParamsSchema }),
  asyncHandler(listPublicProductsController)
);
publicOrderRouter.post(
  "/:orgSlug/orders",
  validateRequest({ params: orgSlugParamsSchema, body: createPublicOrderBodySchema }),
  asyncHandler(createPublicOrderController)
);
publicOrderRouter.get(
  "/:orgSlug/orders/:orderId/status",
  validateRequest({ params: publicOrderParamsSchema }),
  asyncHandler(getPublicOrderStatusController)
);
publicOrderRouter.post(
  "/:orgSlug/orders/:orderId/payment/init",
  validateRequest({ params: publicOrderParamsSchema }),
  asyncHandler(initPublicPaymentController)
);
publicOrderRouter.post(
  "/payments/mock-callback",
  validateRequest({ body: mockPaymentCallbackBodySchema }),
  asyncHandler(mockPaymentCallbackController)
);

export default publicOrderRouter;

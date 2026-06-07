import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  createPublicOrderController,
  demoPaymentCallbackController,
  getPublicOrderStatusController,
  initPublicPaymentWithProviderController,
  listPublicProductsController,
  sepayWebhookController,
} from "./public-order.controller";
import {
  createPublicOrderBodySchema,
  demoPaymentCallbackBodySchema,
  initPublicPaymentBodySchema,
  organizationIdParamsSchema,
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
  validateRequest({ params: publicOrderParamsSchema, body: initPublicPaymentBodySchema }),
  asyncHandler(initPublicPaymentWithProviderController)
);
publicOrderRouter.post(
  "/payments/demo-callback",
  validateRequest({ body: demoPaymentCallbackBodySchema }),
  asyncHandler(demoPaymentCallbackController)
);
publicOrderRouter.post(
  "/payments/mock-callback",
  validateRequest({ body: demoPaymentCallbackBodySchema }),
  asyncHandler(demoPaymentCallbackController)
);
publicOrderRouter.post(
  "/payments/sepay-webhook/:organizationId",
  validateRequest({ params: organizationIdParamsSchema }),
  asyncHandler(sepayWebhookController)
);
publicOrderRouter.post("/payments/sepay-webhook", asyncHandler(sepayWebhookController));

export default publicOrderRouter;

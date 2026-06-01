import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  createPublicOrderController,
  demoPaymentCallbackController,
  getPublicOrderStatusController,
  initPublicPaymentWithProviderController,
  listPublicProductsController,
  vnpayIpnController,
  vnpayReturnController,
} from "./public-order.controller";
import {
  createPublicOrderBodySchema,
  demoPaymentCallbackBodySchema,
  initPublicPaymentBodySchema,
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
  "/payments/manual-confirm",
  validateRequest({ body: demoPaymentCallbackBodySchema }),
  asyncHandler(demoPaymentCallbackController)
);
publicOrderRouter.post(
  "/payments/mock-callback",
  validateRequest({ body: demoPaymentCallbackBodySchema }),
  asyncHandler(demoPaymentCallbackController)
);
publicOrderRouter.get("/payments/vnpay-return", asyncHandler(vnpayReturnController));
publicOrderRouter.get("/payments/vnpay-ipn", asyncHandler(vnpayIpnController));

export default publicOrderRouter;

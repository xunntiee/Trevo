import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  createOrderController,
  getOrderByIdController,
  initOrderGatewayPaymentController,
  listOrdersController,
  returnOrderController,
  updateOrderStatusController,
} from "./order.controller";
import {
  createOrderBodySchema,
  listOrdersQuerySchema,
  orderIdParamsSchema,
  returnOrderBodySchema,
  updateOrderStatusBodySchema,
} from "./order.validation";

const orderRouter = Router();

orderRouter.get(
  "/",
  authorize("order", "view"),
  validateRequest({ query: listOrdersQuerySchema }),
  asyncHandler(listOrdersController)
);
orderRouter.get(
  "/:id",
  authorize("order", "view"),
  validateRequest({ params: orderIdParamsSchema }),
  asyncHandler(getOrderByIdController)
);
orderRouter.post(
  "/",
  authorize("order", "create"),
  validateRequest({ body: createOrderBodySchema }),
  asyncHandler(createOrderController)
);
orderRouter.patch(
  "/:id/status",
  authorize("order", "update"),
  validateRequest({ params: orderIdParamsSchema, body: updateOrderStatusBodySchema }),
  asyncHandler(updateOrderStatusController)
);
orderRouter.post(
  "/:id/return",
  authorize("order", "update"),
  validateRequest({ params: orderIdParamsSchema, body: returnOrderBodySchema }),
  asyncHandler(returnOrderController)
);
orderRouter.post(
  "/:id/payment/init",
  authorize("order", "update"),
  validateRequest({ params: orderIdParamsSchema }),
  asyncHandler(initOrderGatewayPaymentController)
);

export default orderRouter;

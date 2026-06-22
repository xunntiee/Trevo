import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  cancelPurchaseOrderController,
  createPurchaseOrderController,
  getPurchaseOrderByIdController,
  listPurchaseOrdersController,
  markPurchaseOrderOrderedController,
  receivePurchaseOrderController,
} from "./purchase-order.controller";
import {
  createPurchaseOrderBodySchema,
  listPurchaseOrdersQuerySchema,
  purchaseOrderIdParamsSchema,
  receivePurchaseOrderBodySchema,
} from "./purchase-order.validation";

const purchaseOrderRouter = Router();

purchaseOrderRouter.get(
  "/",
  authorize("purchaseOrder", "view"),
  validateRequest({ query: listPurchaseOrdersQuerySchema }),
  asyncHandler(listPurchaseOrdersController)
);
purchaseOrderRouter.get(
  "/:id",
  authorize("purchaseOrder", "view"),
  validateRequest({ params: purchaseOrderIdParamsSchema }),
  asyncHandler(getPurchaseOrderByIdController)
);
purchaseOrderRouter.post(
  "/",
  authorize("purchaseOrder", "create"),
  validateRequest({ body: createPurchaseOrderBodySchema }),
  asyncHandler(createPurchaseOrderController)
);
purchaseOrderRouter.post(
  "/:id/order",
  authorize("purchaseOrder", "update"),
  validateRequest({ params: purchaseOrderIdParamsSchema }),
  asyncHandler(markPurchaseOrderOrderedController)
);
purchaseOrderRouter.post(
  "/:id/receive",
  authorize("purchaseOrder", "update"),
  validateRequest({
    params: purchaseOrderIdParamsSchema,
    body: receivePurchaseOrderBodySchema,
  }),
  asyncHandler(receivePurchaseOrderController)
);
purchaseOrderRouter.post(
  "/:id/cancel",
  authorize("purchaseOrder", "update"),
  validateRequest({ params: purchaseOrderIdParamsSchema }),
  asyncHandler(cancelPurchaseOrderController)
);

export default purchaseOrderRouter;

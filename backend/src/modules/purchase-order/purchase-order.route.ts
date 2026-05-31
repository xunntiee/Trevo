import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  cancelPurchaseOrderController,
  createPurchaseOrderController,
  getPurchaseOrderByIdController,
  listPurchaseOrdersController,
  receivePurchaseOrderController,
} from "./purchase-order.controller";
import {
  createPurchaseOrderBodySchema,
  listPurchaseOrdersQuerySchema,
  purchaseOrderIdParamsSchema,
} from "./purchase-order.validation";

const purchaseOrderRouter = Router();

purchaseOrderRouter.get(
  "/",
  authorize("stock", "view"),
  validateRequest({ query: listPurchaseOrdersQuerySchema }),
  asyncHandler(listPurchaseOrdersController)
);
purchaseOrderRouter.get(
  "/:id",
  authorize("stock", "view"),
  validateRequest({ params: purchaseOrderIdParamsSchema }),
  asyncHandler(getPurchaseOrderByIdController)
);
purchaseOrderRouter.post(
  "/",
  authorize("stock", "create"),
  validateRequest({ body: createPurchaseOrderBodySchema }),
  asyncHandler(createPurchaseOrderController)
);
purchaseOrderRouter.post(
  "/:id/receive",
  authorize("stock", "update"),
  validateRequest({ params: purchaseOrderIdParamsSchema }),
  asyncHandler(receivePurchaseOrderController)
);
purchaseOrderRouter.post(
  "/:id/cancel",
  authorize("stock", "update"),
  validateRequest({ params: purchaseOrderIdParamsSchema }),
  asyncHandler(cancelPurchaseOrderController)
);

export default purchaseOrderRouter;

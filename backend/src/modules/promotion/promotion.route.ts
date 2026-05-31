import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  createPromotionController,
  deletePromotionController,
  getPromotionByIdController,
  listPromotionsController,
  updatePromotionController,
} from "./promotion.controller";
import {
  createPromotionBodySchema,
  listPromotionsQuerySchema,
  promotionIdParamsSchema,
  updatePromotionBodySchema,
} from "./promotion.validation";

const promotionRouter = Router();

promotionRouter.get(
  "/",
  authorize("product", "view"),
  validateRequest({ query: listPromotionsQuerySchema }),
  asyncHandler(listPromotionsController)
);
promotionRouter.get(
  "/:id",
  authorize("product", "view"),
  validateRequest({ params: promotionIdParamsSchema }),
  asyncHandler(getPromotionByIdController)
);
promotionRouter.post(
  "/",
  authorize("product", "create"),
  validateRequest({ body: createPromotionBodySchema }),
  asyncHandler(createPromotionController)
);
promotionRouter.patch(
  "/:id",
  authorize("product", "update"),
  validateRequest({ params: promotionIdParamsSchema, body: updatePromotionBodySchema }),
  asyncHandler(updatePromotionController)
);
promotionRouter.delete(
  "/:id",
  authorize("product", "delete"),
  validateRequest({ params: promotionIdParamsSchema }),
  asyncHandler(deletePromotionController)
);

export default promotionRouter;

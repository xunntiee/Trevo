import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  createProductController,
  deleteProductController,
  getProductByIdController,
  listProductsController,
  updateProductController,
} from "./product.controller";
import {
  createProductBodySchema,
  listProductsQuerySchema,
  productIdParamsSchema,
  updateProductBodySchema,
} from "./product.validation";

const productRouter = Router();

productRouter.get(
  "/",
  authorize("product", "view"),
  validateRequest({ query: listProductsQuerySchema }),
  asyncHandler(listProductsController)
);
productRouter.get(
  "/:id",
  authorize("product", "view"),
  validateRequest({ params: productIdParamsSchema }),
  asyncHandler(getProductByIdController)
);
productRouter.post(
  "/",
  authorize("product", "create"),
  validateRequest({ body: createProductBodySchema }),
  asyncHandler(createProductController)
);
productRouter.patch(
  "/:id",
  authorize("product", "update"),
  validateRequest({ params: productIdParamsSchema, body: updateProductBodySchema }),
  asyncHandler(updateProductController)
);
productRouter.delete(
  "/:id",
  authorize("product", "delete"),
  validateRequest({ params: productIdParamsSchema }),
  asyncHandler(deleteProductController)
);

export default productRouter;

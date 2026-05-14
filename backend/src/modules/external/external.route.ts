import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  createExternalCustomerController,
  createExternalOrderController,
  getExternalCategoryController,
  getExternalCustomerController,
  getExternalOrderController,
  getExternalProductController,
  getExternalStockController,
  listExternalCategoriesController,
  listExternalCustomersController,
  listExternalOrdersController,
  listExternalProductsController,
  updateExternalOrderStatusController,
} from "./external.controller";
import {
  createExternalCustomerBodySchema,
  createExternalOrderBodySchema,
  getExternalCategoryParamsSchema,
  getExternalCustomerParamsSchema,
  getExternalOrderParamsSchema,
  getExternalProductParamsSchema,
  getExternalStockQuerySchema,
  listExternalCustomersQuerySchema,
  listExternalOrdersQuerySchema,
  listExternalProductsQuerySchema,
  updateExternalOrderStatusBodySchema,
} from "./external.validation";

const externalRouter = Router();

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

externalRouter.get(
  "/products",
  validateRequest({ query: listExternalProductsQuerySchema }),
  asyncHandler(listExternalProductsController)
);

externalRouter.get(
  "/products/:id",
  validateRequest({ params: getExternalProductParamsSchema }),
  asyncHandler(getExternalProductController)
);

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

externalRouter.get(
  "/categories",
  asyncHandler(listExternalCategoriesController)
);

externalRouter.get(
  "/categories/:id",
  validateRequest({ params: getExternalCategoryParamsSchema }),
  asyncHandler(getExternalCategoryController)
);

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

externalRouter.post(
  "/orders",
  validateRequest({ body: createExternalOrderBodySchema }),
  asyncHandler(createExternalOrderController)
);

externalRouter.get(
  "/orders",
  validateRequest({ query: listExternalOrdersQuerySchema }),
  asyncHandler(listExternalOrdersController)
);

externalRouter.get(
  "/orders/:id",
  validateRequest({ params: getExternalOrderParamsSchema }),
  asyncHandler(getExternalOrderController)
);

externalRouter.patch(
  "/orders/:id/status",
  validateRequest({
    params: getExternalOrderParamsSchema,
    body: updateExternalOrderStatusBodySchema,
  }),
  asyncHandler(updateExternalOrderStatusController)
);

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

externalRouter.get(
  "/customers",
  validateRequest({ query: listExternalCustomersQuerySchema }),
  asyncHandler(listExternalCustomersController)
);

externalRouter.get(
  "/customers/:id",
  validateRequest({ params: getExternalCustomerParamsSchema }),
  asyncHandler(getExternalCustomerController)
);

externalRouter.post(
  "/customers",
  validateRequest({ body: createExternalCustomerBodySchema }),
  asyncHandler(createExternalCustomerController)
);

// ---------------------------------------------------------------------------
// Stock
// ---------------------------------------------------------------------------

externalRouter.get(
  "/stock",
  validateRequest({ query: getExternalStockQuerySchema }),
  asyncHandler(getExternalStockController)
);

export default externalRouter;

import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  createSupplierController,
  deleteSupplierController,
  getSupplierByIdController,
  listSuppliersController,
  updateSupplierController,
} from "./supplier.controller";
import {
  createSupplierBodySchema,
  listSuppliersQuerySchema,
  supplierIdParamsSchema,
  updateSupplierBodySchema,
} from "./supplier.validation";

const supplierRouter = Router();

supplierRouter.get(
  "/",
  authorize("supplier", "view"),
  validateRequest({ query: listSuppliersQuerySchema }),
  asyncHandler(listSuppliersController)
);
supplierRouter.get(
  "/:id",
  authorize("supplier", "view"),
  validateRequest({ params: supplierIdParamsSchema }),
  asyncHandler(getSupplierByIdController)
);
supplierRouter.post(
  "/",
  authorize("supplier", "create"),
  validateRequest({ body: createSupplierBodySchema }),
  asyncHandler(createSupplierController)
);
supplierRouter.patch(
  "/:id",
  authorize("supplier", "update"),
  validateRequest({ params: supplierIdParamsSchema, body: updateSupplierBodySchema }),
  asyncHandler(updateSupplierController)
);
supplierRouter.delete(
  "/:id",
  authorize("supplier", "delete"),
  validateRequest({ params: supplierIdParamsSchema }),
  asyncHandler(deleteSupplierController)
);

export default supplierRouter;

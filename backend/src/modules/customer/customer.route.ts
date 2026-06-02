import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  createCustomerController,
  deleteCustomerController,
  getCustomerByIdController,
  listCustomersController,
  redeemCustomerLoyaltyController,
  updateCustomerController,
} from "./customer.controller";
import {
  createCustomerBodySchema,
  customerIdParamsSchema,
  listCustomersQuerySchema,
  redeemCustomerLoyaltyBodySchema,
  updateCustomerBodySchema,
} from "./customer.validation";

const customerRouter = Router();

customerRouter.get(
  "/",
  authorize("customer", "view"),
  validateRequest({ query: listCustomersQuerySchema }),
  asyncHandler(listCustomersController)
);
customerRouter.get(
  "/:id",
  authorize("customer", "view"),
  validateRequest({ params: customerIdParamsSchema }),
  asyncHandler(getCustomerByIdController)
);
customerRouter.post(
  "/",
  authorize("customer", "create"),
  validateRequest({ body: createCustomerBodySchema }),
  asyncHandler(createCustomerController)
);
customerRouter.patch(
  "/:id",
  authorize("customer", "update"),
  validateRequest({ params: customerIdParamsSchema, body: updateCustomerBodySchema }),
  asyncHandler(updateCustomerController)
);
customerRouter.post(
  "/:id/loyalty/redeem",
  authorize("customer", "update"),
  validateRequest({ params: customerIdParamsSchema, body: redeemCustomerLoyaltyBodySchema }),
  asyncHandler(redeemCustomerLoyaltyController)
);
customerRouter.delete(
  "/:id",
  authorize("customer", "delete"),
  validateRequest({ params: customerIdParamsSchema }),
  asyncHandler(deleteCustomerController)
);

export default customerRouter;

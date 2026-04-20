import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import {
  createCustomerController,
  deleteCustomerController,
  getCustomerByIdController,
  listCustomersController,
  updateCustomerController,
} from "./customer.controller";

const customerRouter = Router();

customerRouter.get("/", asyncHandler(listCustomersController));
customerRouter.get("/:id", asyncHandler(getCustomerByIdController));
customerRouter.post("/", asyncHandler(createCustomerController));
customerRouter.patch("/:id", asyncHandler(updateCustomerController));
customerRouter.delete("/:id", asyncHandler(deleteCustomerController));

export default customerRouter;

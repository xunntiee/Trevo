import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import {
  createOrderController,
  listOrdersController,
  updateOrderStatusController,
} from "./order.controller";

const orderRouter = Router();

orderRouter.get("/", asyncHandler(listOrdersController));
orderRouter.post("/", asyncHandler(createOrderController));
orderRouter.patch("/:id/status", asyncHandler(updateOrderStatusController));

export default orderRouter;

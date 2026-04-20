import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import {
  createProductController,
  deleteProductController,
  getProductByIdController,
  listProductsController,
  updateProductController,
} from "./product.controller";

const productRouter = Router();

productRouter.get("/", asyncHandler(listProductsController));
productRouter.get("/:id", asyncHandler(getProductByIdController));
productRouter.post("/", asyncHandler(createProductController));
productRouter.patch("/:id", asyncHandler(updateProductController));
productRouter.delete("/:id", asyncHandler(deleteProductController));

export default productRouter;

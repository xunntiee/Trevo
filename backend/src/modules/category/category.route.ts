import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import {
  createCategoryController,
  deleteCategoryController,
  getCategoryByIdController,
  listCategoriesController,
  updateCategoryController,
} from "./category.controller";

const categoryRouter = Router();

categoryRouter.get("/", asyncHandler(listCategoriesController));
categoryRouter.get("/:id", asyncHandler(getCategoryByIdController));
categoryRouter.post("/", asyncHandler(createCategoryController));
categoryRouter.patch("/:id", asyncHandler(updateCategoryController));
categoryRouter.delete("/:id", asyncHandler(deleteCategoryController));

export default categoryRouter;

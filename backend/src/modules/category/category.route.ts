import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  createCategoryController,
  deleteCategoryController,
  getCategoryByIdController,
  listCategoriesController,
  updateCategoryController,
} from "./category.controller";
import {
  categoryIdParamsSchema,
  createCategoryBodySchema,
  updateCategoryBodySchema,
} from "./category.validation";

const categoryRouter = Router();

categoryRouter.get(
  "/",
  authorize("category", "view"),
  asyncHandler(listCategoriesController)
);
categoryRouter.get(
  "/:id",
  authorize("category", "view"),
  validateRequest({ params: categoryIdParamsSchema }),
  asyncHandler(getCategoryByIdController)
);
categoryRouter.post(
  "/",
  authorize("category", "create"),
  validateRequest({ body: createCategoryBodySchema }),
  asyncHandler(createCategoryController)
);
categoryRouter.patch(
  "/:id",
  authorize("category", "update"),
  validateRequest({ params: categoryIdParamsSchema, body: updateCategoryBodySchema }),
  asyncHandler(updateCategoryController)
);
categoryRouter.delete(
  "/:id",
  authorize("category", "delete"),
  validateRequest({ params: categoryIdParamsSchema }),
  asyncHandler(deleteCategoryController)
);

export default categoryRouter;

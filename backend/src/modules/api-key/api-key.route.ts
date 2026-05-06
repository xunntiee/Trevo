import { Router } from "express";
import { authorize } from "../../lib/access-control";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  createApiKeyController,
  listApiKeysController,
  revokeApiKeyController,
} from "./api-key.controller";
import {
  apiKeyIdParamsSchema,
  createApiKeyBodySchema,
} from "./api-key.validation";

const apiKeyRouter = Router();

apiKeyRouter.get(
  "/",
  authorize("apiKey", "view"),
  asyncHandler(listApiKeysController)
);
apiKeyRouter.post(
  "/",
  authorize("apiKey", "create"),
  validateRequest({ body: createApiKeyBodySchema }),
  asyncHandler(createApiKeyController)
);
apiKeyRouter.post(
  "/:id/revoke",
  authorize("apiKey", "update"),
  validateRequest({ params: apiKeyIdParamsSchema }),
  asyncHandler(revokeApiKeyController)
);

export default apiKeyRouter;

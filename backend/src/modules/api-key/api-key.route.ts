import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import {
  createApiKeyController,
  listApiKeysController,
  revokeApiKeyController,
} from "./api-key.controller";

const apiKeyRouter = Router();

apiKeyRouter.get("/", asyncHandler(listApiKeysController));
apiKeyRouter.post("/", asyncHandler(createApiKeyController));
apiKeyRouter.post("/:id/revoke", asyncHandler(revokeApiKeyController));

export default apiKeyRouter;


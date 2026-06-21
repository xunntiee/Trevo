import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { validateRequest } from "../../middlewares/validate-request.middleware";
import {
  chatWithAssistantController,
  getAiConversationMessagesController,
  listAiConversationsController,
  saveAiFeedbackController,
} from "./ai-assistant.controller";
import {
  aiChatBodySchema,
  aiConversationParamsSchema,
  aiFeedbackBodySchema,
  aiFeedbackParamsSchema,
} from "./ai-assistant.validation";

const aiAssistantRouter = Router();

aiAssistantRouter.post(
  "/chat",
  validateRequest({ body: aiChatBodySchema }),
  asyncHandler(chatWithAssistantController)
);
aiAssistantRouter.get(
  "/conversations",
  asyncHandler(listAiConversationsController)
);
aiAssistantRouter.get(
  "/conversations/:conversationId/messages",
  validateRequest({ params: aiConversationParamsSchema }),
  asyncHandler(getAiConversationMessagesController)
);
aiAssistantRouter.post(
  "/messages/:messageId/feedback",
  validateRequest({
    params: aiFeedbackParamsSchema,
    body: aiFeedbackBodySchema,
  }),
  asyncHandler(saveAiFeedbackController)
);

export default aiAssistantRouter;


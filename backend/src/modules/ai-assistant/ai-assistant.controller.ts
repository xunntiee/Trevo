import type { RequestHandler } from "express";
import { sendSuccess } from "../../lib/api-response";
import {
  chatWithAssistantService,
  getAiConversationMessagesService,
  listAiConversationsService,
  saveAiFeedbackService,
} from "./ai-assistant.service";

export const chatWithAssistantController: RequestHandler = async (req, res) => {
  const result = await chatWithAssistantService({
    organizationId: req.organizationId!,
    userId: req.userId!,
    message: req.body.message,
    conversationId: req.body.conversationId,
    pageContext: req.body.pageContext,
  });
  sendSuccess(res, result);
};

export const listAiConversationsController: RequestHandler = async (
  req,
  res
) => {
  const result = await listAiConversationsService({
    organizationId: req.organizationId!,
    userId: req.userId!,
  });
  sendSuccess(res, result);
};

export const getAiConversationMessagesController: RequestHandler = async (
  req,
  res
) => {
  const result = await getAiConversationMessagesService({
    organizationId: req.organizationId!,
    userId: req.userId!,
    conversationId: req.params.conversationId,
  });
  sendSuccess(res, result);
};

export const saveAiFeedbackController: RequestHandler = async (req, res) => {
  const result = await saveAiFeedbackService({
    organizationId: req.organizationId!,
    userId: req.userId!,
    messageId: req.params.messageId,
    rating: req.body.rating,
    comment: req.body.comment,
  });
  sendSuccess(res, result);
};


import { z } from "zod";

export const aiChatBodySchema = z
  .object({
    message: z.string().trim().min(1).max(1_000),
    conversationId: z.uuid().optional(),
    pageContext: z.string().trim().max(120).optional(),
  })
  .strict();

export const aiConversationParamsSchema = z
  .object({
    conversationId: z.uuid(),
  })
  .strict();

export const aiFeedbackParamsSchema = z
  .object({
    messageId: z.uuid(),
  })
  .strict();

export const aiFeedbackBodySchema = z
  .object({
    rating: z.enum(["helpful", "not_helpful"]),
    comment: z.string().trim().max(500).optional(),
  })
  .strict();


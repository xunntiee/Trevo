import type { ApiContext, ApiEnvelope } from "@/lib/api-client.core";
import { api, withContext } from "@/lib/api-client.core";

export type AiAssistantMessage = {
  id: string;
  role: "assistant";
  content: string;
  sourceLabel?: string;
  href?: string;
  createdAt: string;
};

export type AiChatResponse = {
  conversationId: string;
  message: AiAssistantMessage;
};

export async function chatWithTrevoAi(
  context: ApiContext,
  payload: {
    message: string;
    conversationId?: string;
    pageContext?: string;
  },
) {
  const response = await api.post<ApiEnvelope<AiChatResponse>>(
    "/ai/chat",
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function saveTrevoAiFeedback(
  context: ApiContext,
  messageId: string,
  payload: {
    rating: "helpful" | "not_helpful";
    comment?: string;
  },
) {
  const response = await api.post<ApiEnvelope<unknown>>(
    `/ai/messages/${messageId}/feedback`,
    payload,
    withContext(context),
  );
  return response.data.data;
}


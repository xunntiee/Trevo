import { randomUUID } from "node:crypto";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "../../db";
import {
  aiConversations,
  aiFeedback,
  aiMessages,
  aiToolCalls,
} from "../../db/schema";
import { env } from "../../config/env";
import { HttpError } from "../../lib/http-error";
import { generateGeminiAssistantReply } from "./ai-assistant.gemini";
import { executeAssistantRuleTool } from "./ai-assistant.tools";

type AiRequestContext = {
  organizationId: string;
  userId: string;
};

type ChatInput = AiRequestContext & {
  message: string;
  conversationId?: string;
  pageContext?: string;
};

function buildConversationTitle(message: string) {
  const compact = message.replace(/\s+/g, " ").trim();
  return compact.length <= 72 ? compact : `${compact.slice(0, 69)}...`;
}

async function resolveConversation(input: ChatInput) {
  if (input.conversationId) {
    const existing = await db.query.aiConversations.findFirst({
      where: and(
        eq(aiConversations.id, input.conversationId),
        eq(aiConversations.organizationId, input.organizationId),
        eq(aiConversations.userId, input.userId)
      ),
    });

    if (!existing) {
      throw new HttpError(404, "AI conversation not found");
    }

    return existing;
  }

  const now = new Date();
  const [created] = await db
    .insert(aiConversations)
    .values({
      id: randomUUID(),
      organizationId: input.organizationId,
      userId: input.userId,
      title: buildConversationTitle(input.message),
      lastMessageAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  return created;
}

async function getConversationHistory(conversationId: string, organizationId: string) {
  const rows = await db.query.aiMessages.findMany({
    where: and(
      eq(aiMessages.conversationId, conversationId),
      eq(aiMessages.organizationId, organizationId)
    ),
    orderBy: [desc(aiMessages.createdAt)],
    limit: Math.max(1, env.AI_MAX_HISTORY_MESSAGES),
  });

  return rows
    .slice()
    .reverse()
    .map((row) => ({
      role: (row.role === "assistant" ? "assistant" : "user") as
        | "assistant"
        | "user",
      content: row.content,
    }));
}

export async function chatWithAssistantService(input: ChatInput) {
  const conversation = await resolveConversation(input);
  const now = new Date();
  const userMessageId = randomUUID();

  await db.transaction(async (tx) => {
    await tx.insert(aiMessages).values({
      id: userMessageId,
      conversationId: conversation.id,
      organizationId: input.organizationId,
      role: "user",
      content: input.message,
      metadata: input.pageContext ? { pageContext: input.pageContext } : null,
      createdAt: now,
    });
    await tx
      .update(aiConversations)
      .set({
        lastMessageAt: now,
        updatedAt: now,
      })
      .where(eq(aiConversations.id, conversation.id));
  });

  const startedAt = Date.now();
  try {
    const history = await getConversationHistory(
      conversation.id,
      input.organizationId
    );
    const context = {
      organizationId: input.organizationId,
      userId: input.userId,
    };
    const result = env.AI_PROVIDER === "gemini"
      ? await generateGeminiAssistantReply(context, {
        message: input.message,
        pageContext: input.pageContext,
        history,
      }).catch(async (error) => {
        const fallback = await executeAssistantRuleTool(context, input.message);
        return {
          ...fallback,
          fallbackReason: error instanceof Error ? error.message : "Gemini request failed",
        };
      })
      : await executeAssistantRuleTool(context, input.message);
    const assistantMessageId = randomUUID();
    const completedAt = new Date();

    await db.transaction(async (tx) => {
      await tx.insert(aiMessages).values({
        id: assistantMessageId,
        conversationId: conversation.id,
        organizationId: input.organizationId,
        role: "assistant",
        content: result.content,
        metadata: {
          intent: result.intent,
          sourceLabel: result.sourceLabel,
          href: result.href,
          provider: result.provider,
          model: result.model,
          fallbackReason: result.fallbackReason,
        },
        createdAt: completedAt,
      });

      if (result.toolCalls.length > 0) {
        await tx.insert(aiToolCalls).values(
          result.toolCalls.map((toolCall) => ({
            id: randomUUID(),
            conversationId: conversation.id,
            messageId: assistantMessageId,
            organizationId: input.organizationId,
            toolName: toolCall.toolName,
            input: toolCall.toolInput,
            output: toolCall.toolOutput,
            status: "completed",
            durationMs: Date.now() - startedAt,
            createdAt: completedAt,
          }))
        );
      }

      await tx
        .update(aiConversations)
        .set({
          lastMessageAt: completedAt,
          updatedAt: completedAt,
        })
        .where(eq(aiConversations.id, conversation.id));
    });

    return {
      conversationId: conversation.id,
      message: {
        id: assistantMessageId,
        role: "assistant" as const,
        content: result.content,
        sourceLabel: result.sourceLabel,
        href: result.href,
        provider: result.provider,
        model: result.model,
        createdAt: completedAt.toISOString(),
      },
    };
  } catch (error) {
    await db.insert(aiToolCalls).values({
      id: randomUUID(),
      conversationId: conversation.id,
      messageId: userMessageId,
      organizationId: input.organizationId,
      toolName: "tool_resolution",
      input: { message: input.message },
      output: null,
      status: "failed",
      error: error instanceof Error ? error.message : "Unknown tool error",
      durationMs: Date.now() - startedAt,
      createdAt: new Date(),
    });
    throw error;
  }
}

export async function listAiConversationsService(input: AiRequestContext) {
  return db.query.aiConversations.findMany({
    where: and(
      eq(aiConversations.organizationId, input.organizationId),
      eq(aiConversations.userId, input.userId)
    ),
    orderBy: [desc(aiConversations.lastMessageAt)],
    limit: 30,
  });
}

export async function getAiConversationMessagesService(
  input: AiRequestContext & { conversationId: string }
) {
  const conversation = await db.query.aiConversations.findFirst({
    where: and(
      eq(aiConversations.id, input.conversationId),
      eq(aiConversations.organizationId, input.organizationId),
      eq(aiConversations.userId, input.userId)
    ),
    columns: { id: true },
  });

  if (!conversation) {
    throw new HttpError(404, "AI conversation not found");
  }

  return db.query.aiMessages.findMany({
    where: and(
      eq(aiMessages.conversationId, input.conversationId),
      eq(aiMessages.organizationId, input.organizationId)
    ),
    orderBy: [asc(aiMessages.createdAt)],
  });
}

export async function saveAiFeedbackService(
  input: AiRequestContext & {
    messageId: string;
    rating: "helpful" | "not_helpful";
    comment?: string;
  }
) {
  const message = await db
    .select({ id: aiMessages.id })
    .from(aiMessages)
    .innerJoin(
      aiConversations,
      eq(aiConversations.id, aiMessages.conversationId)
    )
    .where(
      and(
        eq(aiMessages.id, input.messageId),
        eq(aiMessages.organizationId, input.organizationId),
        eq(aiMessages.role, "assistant"),
        eq(aiConversations.userId, input.userId)
      )
    )
    .limit(1);

  if (!message[0]) {
    throw new HttpError(404, "AI message not found");
  }

  const now = new Date();
  const [feedback] = await db
    .insert(aiFeedback)
    .values({
      id: randomUUID(),
      messageId: input.messageId,
      organizationId: input.organizationId,
      userId: input.userId,
      rating: input.rating,
      comment: input.comment ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [aiFeedback.messageId, aiFeedback.userId],
      set: {
        rating: input.rating,
        comment: input.comment ?? null,
        updatedAt: now,
      },
    })
    .returning();

  return feedback;
}

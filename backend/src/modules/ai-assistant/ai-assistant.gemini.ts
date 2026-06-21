import {
  createModelContent,
  createPartFromFunctionCall,
  createPartFromFunctionResponse,
  FunctionCallingConfigMode,
  GoogleGenAI,
  type Content,
  type FunctionCall,
} from "@google/genai";
import { env } from "../../config/env";
import {
  executeAssistantRuleTool,
  getGeminiFunctionDeclarations,
  runAssistantToolByName,
} from "./ai-assistant.tools";
import type { AiAssistantReply, AiToolExecution, ToolContext } from "./ai-assistant.types";

type ConversationTurn = {
  role: "user" | "assistant";
  content: string;
};

type GeminiChatInput = {
  message: string;
  pageContext?: string;
  history: ConversationTurn[];
};

let geminiClient: GoogleGenAI | null = null;

function getGeminiClient() {
  if (!env.GEMINI_API_KEY) {
    return null;
  }

  geminiClient ??= new GoogleGenAI({
    apiKey: env.GEMINI_API_KEY,
  });

  return geminiClient;
}

function buildSystemInstruction(pageContext?: string) {
  const pageLine = pageContext
    ? `Nguoi dung hien dang o man hinh: ${pageContext}. Uu tien bo canh nay neu cau hoi lien quan.`
    : "Khong co page context cu the. Hay suy luan tu cau hoi cua nguoi dung.";

  return [
    "Ban la Trevo AI Assistant cho he thong ERP ban hang da tenant.",
    "Chi duoc dung du lieu da co trong cuoc tro chuyen hoac tu cac tool noi bo an toan.",
    "Khong duoc bịa so lieu, khong duoc suy doan du lieu kinh doanh neu chua co tool xac nhan.",
    "Neu nguoi dung hoi chao hoi, huong dan chung, hoac cau khong can so lieu thi co the tra loi truc tiep bang tieng Viet ngan gon.",
    "Neu nguoi dung hoi ve doanh thu, don hang, khach hang, san pham, ton kho thi uu tien goi tool phu hop truoc khi tra loi.",
    "Ket luan ngan gon, ro rang, uu tien insight co the hanh dong.",
    pageLine,
  ].join("\n");
}

function mapHistoryToGeminiContents(history: ConversationTurn[]): Content[] {
  return history.map((item) => ({
    role: item.role === "assistant" ? "model" : "user",
    parts: [{ text: item.content }],
  }));
}

function pickSource(toolCalls: AiToolExecution[]) {
  if (toolCalls.length === 0) {
    return {};
  }

  if (toolCalls.length === 1) {
    return {
      sourceLabel: toolCalls[0].sourceLabel,
      href: toolCalls[0].href,
    };
  }

  return {
    sourceLabel: "Du lieu tong hop tu nhieu nguon noi bo",
    href: "/",
  };
}

function fallbackContentFromTools(toolCalls: AiToolExecution[]) {
  if (toolCalls.length === 0) {
    return "Toi chua co du du lieu de tra loi chac chan. Ban co the hoi cu the hon ve doanh thu, khach hang, san pham hoac ton kho.";
  }

  return "Toi da doc du lieu noi bo va tong hop xong. Ban co the hoi hep hon theo ky, san pham, khach hang hoac ton kho de toi tra loi chinh xac hon.";
}

async function executeGeminiToolCalls(
  context: ToolContext,
  functionCalls: FunctionCall[]
) {
  const toolCalls: AiToolExecution[] = [];
  const modelParts = [];
  const toolResponseParts = [];

  for (const call of functionCalls) {
    if (!call.name) {
      continue;
    }

    const toolResult = await runAssistantToolByName(
      context,
      call.name,
      call.args ?? {}
    );

    toolCalls.push(toolResult);
    modelParts.push(
      createPartFromFunctionCall(
        call.name,
        (call.args ?? {}) as Record<string, unknown>
      )
    );
    toolResponseParts.push(
      createPartFromFunctionResponse(
        call.id ?? call.name,
        call.name,
        {
          data: toolResult.toolOutput,
          sourceLabel: toolResult.sourceLabel,
          href: toolResult.href,
        }
      )
    );
  }

  return {
    toolCalls,
    modelContent: createModelContent(modelParts),
    toolResponseContent: {
      role: "user" as const,
      parts: toolResponseParts,
    },
  };
}

export async function generateGeminiAssistantReply(
  context: ToolContext,
  input: GeminiChatInput
): Promise<AiAssistantReply> {
  const client = getGeminiClient();
  if (!client) {
    const fallback = await executeAssistantRuleTool(context, input.message);
    return {
      ...fallback,
      fallbackReason: "Gemini API key is not configured",
    };
  }

  const contents = mapHistoryToGeminiContents(input.history);
  const baseConfig = {
    systemInstruction: buildSystemInstruction(input.pageContext),
    maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS,
    temperature: env.AI_TEMPERATURE,
  };

  const firstPass = await client.models.generateContent({
    model: env.GEMINI_MODEL,
    contents,
    config: {
      ...baseConfig,
      tools: [{ functionDeclarations: getGeminiFunctionDeclarations() }],
      toolConfig: {
        functionCallingConfig: {
          mode: FunctionCallingConfigMode.AUTO,
        },
      },
    },
  });

  const functionCalls = firstPass.functionCalls ?? [];
  if (functionCalls.length === 0) {
    const directText = firstPass.text?.trim();
    if (directText) {
      return {
        intent: "unsupported",
        provider: "gemini",
        model: env.GEMINI_MODEL,
        content: directText,
        toolCalls: [],
      };
    }

    const fallback = await executeAssistantRuleTool(context, input.message);
    return {
      ...fallback,
      fallbackReason: "Gemini returned no text and no tool call",
    };
  }

  const executed = await executeGeminiToolCalls(context, functionCalls);
  const secondPass = await client.models.generateContent({
    model: env.GEMINI_MODEL,
    contents: [
      ...contents,
      executed.modelContent,
      executed.toolResponseContent,
    ],
    config: baseConfig,
  });

  const naturalText =
    secondPass.text?.trim() || fallbackContentFromTools(executed.toolCalls);
  const pickedSource = pickSource(executed.toolCalls);

  return {
    intent: executed.toolCalls.length > 0 ? "summary" : "unsupported",
    provider: "gemini",
    model: env.GEMINI_MODEL,
    content: naturalText,
    toolCalls: executed.toolCalls,
    ...pickedSource,
  };
}

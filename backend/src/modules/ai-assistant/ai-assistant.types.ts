import type { AiAssistantIntent } from "./ai-assistant.intent";

export type ToolContext = {
  organizationId: string;
  userId: string;
};

export type AiToolName =
  | "get_inventory_risks"
  | "get_top_products"
  | "get_top_customers"
  | "get_business_summary";

export type AiToolExecution = {
  toolName: AiToolName;
  toolInput: Record<string, unknown>;
  toolOutput: unknown;
  sourceLabel?: string;
  href?: string;
};

export type AiAssistantReply = {
  intent: AiAssistantIntent;
  provider: "rule_based" | "gemini";
  model?: string;
  content: string;
  sourceLabel?: string;
  href?: string;
  toolCalls: AiToolExecution[];
  fallbackReason?: string;
};

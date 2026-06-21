import {
  getDashboardStockRiskService,
  getDashboardSummaryService,
  getDashboardTopCustomersService,
  getDashboardTopProductsService,
} from "../dashboard/dashboard.service";
import {
  detectAssistantIntent,
  type AiAssistantIntent,
} from "./ai-assistant.intent";
import type {
  AiAssistantReply,
  AiToolExecution,
  AiToolName,
  ToolContext,
} from "./ai-assistant.types";

type DateRange = {
  label: string;
  from: Date;
  to: Date;
  previousFrom: Date;
  previousTo: Date;
};

type AiPeriodKey = "today" | "this_week" | "this_month" | "last_30_days";

function startOfDay(value: Date) {
  const result = new Date(value);
  result.setHours(0, 0, 0, 0);
  return result;
}

function endOfDay(value: Date) {
  const result = new Date(value);
  result.setHours(23, 59, 59, 999);
  return result;
}

function resolveRange(prompt: string, now = new Date()): DateRange {
  const normalized = prompt.toLocaleLowerCase("vi-VN");
  let from = startOfDay(now);
  let label = "hom nay";

  if (normalized.includes("thang")) {
    from = new Date(now.getFullYear(), now.getMonth(), 1);
    label = "thang nay";
  } else if (normalized.includes("tuan")) {
    const mondayOffset = (now.getDay() + 6) % 7;
    from.setDate(from.getDate() - mondayOffset);
    label = "tuan nay";
  } else if (
    normalized.includes("30 ngay")
    || normalized.includes("gan day")
  ) {
    from.setDate(from.getDate() - 29);
    label = "30 ngay gan day";
  }

  const to = endOfDay(now);
  const duration = to.getTime() - from.getTime() + 1;
  const previousTo = new Date(from.getTime() - 1);
  const previousFrom = new Date(previousTo.getTime() - duration + 1);

  return { label, from, to, previousFrom, previousTo };
}

function resolvePeriodRange(period?: string) {
  const now = new Date();

  if (period === "this_month") {
    return resolveRange("thang", now);
  }
  if (period === "this_week") {
    return resolveRange("tuan", now);
  }
  if (period === "last_30_days") {
    return resolveRange("30 ngay", now);
  }

  return resolveRange("hom nay", now);
}

function inferPeriodFromPrompt(prompt: string): AiPeriodKey {
  const normalized = prompt.toLocaleLowerCase("vi-VN");
  if (normalized.includes("thang")) {
    return "this_month";
  }
  if (normalized.includes("tuan")) {
    return "this_week";
  }
  if (normalized.includes("30 ngay")) {
    return "last_30_days";
  }
  return "today";
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDelta(current: number, previous: number) {
  if (previous === 0) {
    return current === 0
      ? "khong doi"
      : "chua co du lieu ky truoc de so sanh";
  }

  const percent = ((current - previous) / Math.abs(previous)) * 100;
  if (Math.abs(percent) < 0.05) {
    return "gan nhu khong doi";
  }

  return `${percent > 0 ? "tang" : "giam"} ${Math.abs(percent).toLocaleString(
    "vi-VN",
    { maximumFractionDigits: 1 }
  )}%`;
}

function serializeRange(range: DateRange) {
  return {
    label: range.label,
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    previousFrom: range.previousFrom.toISOString(),
    previousTo: range.previousTo.toISOString(),
  };
}

function buildDashboardRangeHref(period: AiPeriodKey) {
  return `/?range=${period}`;
}

function clampLimit(value: unknown, fallback = 5) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.min(10, Math.max(1, Math.trunc(parsed)));
}

async function runStockRiskTool(context: ToolContext): Promise<AiToolExecution> {
  const rows = await getDashboardStockRiskService(context);

  return {
    toolName: "get_inventory_risks",
    toolInput: {},
    toolOutput: rows,
    sourceLabel: "Du lieu ton kho hien tai",
    href: "/stocks",
  };
}

async function runTopProductsTool(
  context: ToolContext,
  period: AiPeriodKey,
  limit = 5
): Promise<AiToolExecution> {
  const range = resolvePeriodRange(period);
  const rows = await getDashboardTopProductsService({
    ...context,
    from: range.from,
    to: range.to,
  });

  return {
    toolName: "get_top_products",
    toolInput: { ...serializeRange(range), limit },
    toolOutput: rows.slice(0, limit),
    sourceLabel: `Don hang ${range.label}`,
    href: buildDashboardRangeHref(period),
  };
}

async function runTopCustomersTool(
  context: ToolContext,
  period: AiPeriodKey,
  limit = 5
): Promise<AiToolExecution> {
  const range = resolvePeriodRange(period);
  const rows = await getDashboardTopCustomersService({
    ...context,
    from: range.from,
    to: range.to,
  });

  return {
    toolName: "get_top_customers",
    toolInput: { ...serializeRange(range), limit },
    toolOutput: rows.slice(0, limit),
    sourceLabel: `Don hang ${range.label}`,
    href: buildDashboardRangeHref(period),
  };
}

async function runSummaryTool(
  context: ToolContext,
  period: AiPeriodKey
): Promise<AiToolExecution> {
  const range = resolvePeriodRange(period);
  const summary = await getDashboardSummaryService({
    ...context,
    from: range.from,
    to: range.to,
    previousFrom: range.previousFrom,
    previousTo: range.previousTo,
  });

  return {
    toolName: "get_business_summary",
    toolInput: serializeRange(range),
    toolOutput: summary,
    sourceLabel: `Dashboard ${range.label}`,
    href: buildDashboardRangeHref(period),
  };
}

function buildRuleBasedSummary(tool: AiToolExecution) {
  if (tool.toolName === "get_inventory_risks") {
    const rows = Array.isArray(tool.toolOutput) ? tool.toolOutput : [];
    if (rows.length === 0) {
      return "Hien khong co san pham nao nam trong nhom canh bao ton kho. Ton kho dang o muc an toan theo cac nguong da cau hinh.";
    }

    const details = rows
      .slice(0, 5)
      .map((row, index) => {
        const threshold = row.reorderPoint ?? row.lowStockThreshold;
        const thresholdText = threshold === null ? "" : `, nguong ${threshold}`;
        return `${index + 1}. ${row.name}: con ${row.currentStock}${thresholdText}`;
      })
      .join("\n");

    return `Co ${rows.length} san pham can chu y ve ton kho:\n\n${details}${
      rows.length > 5 ? `\n\nVa ${rows.length - 5} san pham khac.` : ""
    }`;
  }

  if (tool.toolName === "get_top_products") {
    const rows = Array.isArray(tool.toolOutput) ? tool.toolOutput : [];
    const rangeLabel = String(tool.toolInput.label ?? "ky da chon");
    if (rows.length === 0) {
      return `Chua co du lieu san pham ban ra trong ${rangeLabel}.`;
    }

    const details = rows
      .map(
        (row, index) =>
          `${index + 1}. ${row.name}: ${row.quantity.toLocaleString(
            "vi-VN"
          )} san pham, ${formatCurrency(row.revenue)}`
      )
      .join("\n");

    return `Top san pham ban chay trong ${rangeLabel}:\n\n${details}`;
  }

  if (tool.toolName === "get_top_customers") {
    const rows = Array.isArray(tool.toolOutput) ? tool.toolOutput : [];
    const rangeLabel = String(tool.toolInput.label ?? "ky da chon");
    if (rows.length === 0) {
      return `Chua co du lieu khach hang phat sinh giao dich trong ${rangeLabel}.`;
    }

    const details = rows
      .map(
        (row, index) =>
          `${index + 1}. ${row.name}: ${formatCurrency(
            row.revenue
          )} tu ${row.orders.toLocaleString("vi-VN")} don`
      )
      .join("\n");

    return `Khach hang chi tieu cao nhat trong ${rangeLabel}:\n\n${details}`;
  }

  const summary = tool.toolOutput as Awaited<ReturnType<typeof getDashboardSummaryService>>;
  const rangeLabel = String(tool.toolInput.label ?? "ky da chon");
  const { current, previous, cashflow } = summary;

  return [
    `Tom tat ${rangeLabel}:`,
    "",
    `• Doanh thu: ${formatCurrency(current.revenue)} (${formatDelta(
      current.revenue,
      previous.revenue
    )} so voi ky truoc)`,
    `• Don hang: ${current.orderCount.toLocaleString("vi-VN")} don`,
    `• San pham da ban: ${current.unitsSold.toLocaleString("vi-VN")}`,
    `• Dang xu ly: ${current.processingOrders.toLocaleString("vi-VN")} don`,
    `• Tien vao: ${formatCurrency(cashflow.current.income)}`,
    `• Chi phi: ${formatCurrency(cashflow.current.expense)}`,
    `• Dong tien thuan: ${formatCurrency(cashflow.current.net)}`,
  ].join("\n");
}

export function getGeminiFunctionDeclarations() {
  return [
    {
      name: "get_business_summary",
      description:
        "Lay tong quan doanh thu, don hang, san pham da ban, dong tien, chi phi trong mot ky gan day.",
      parametersJsonSchema: {
        type: "object",
        properties: {
          period: {
            type: "string",
            enum: ["today", "this_week", "this_month", "last_30_days"],
            description: "Ky can tong hop du lieu.",
          },
        },
      },
    },
    {
      name: "get_top_products",
      description:
        "Lay danh sach san pham ban chay nhat trong mot ky, kem doanh thu va so luong.",
      parametersJsonSchema: {
        type: "object",
        properties: {
          period: {
            type: "string",
            enum: ["today", "this_week", "this_month", "last_30_days"],
          },
          limit: {
            type: "number",
            description: "So luong san pham tra ve, toi da 10.",
          },
        },
      },
    },
    {
      name: "get_top_customers",
      description:
        "Lay danh sach khach hang chi tieu cao nhat trong mot ky, kem doanh thu va so don.",
      parametersJsonSchema: {
        type: "object",
        properties: {
          period: {
            type: "string",
            enum: ["today", "this_week", "this_month", "last_30_days"],
          },
          limit: {
            type: "number",
            description: "So luong khach hang tra ve, toi da 10.",
          },
        },
      },
    },
    {
      name: "get_inventory_risks",
      description:
        "Lay danh sach san pham dang canh bao ton kho thap hoac sap het hang.",
      parametersJsonSchema: {
        type: "object",
        properties: {
          limit: {
            type: "number",
            description: "So luong san pham canh bao tra ve, toi da 10.",
          },
        },
      },
    },
  ];
}

export async function runAssistantToolByName(
  context: ToolContext,
  toolName: string,
  args: Record<string, unknown>
): Promise<AiToolExecution> {
  const period = (args.period as AiPeriodKey | undefined) ?? "today";
  const limit = clampLimit(args.limit, 5);

  switch (toolName as AiToolName) {
    case "get_inventory_risks": {
      const tool = await runStockRiskTool(context);
      return {
        ...tool,
        toolOutput: Array.isArray(tool.toolOutput)
          ? tool.toolOutput.slice(0, limit)
          : tool.toolOutput,
        toolInput: { ...tool.toolInput, limit },
      };
    }
    case "get_top_products":
      return runTopProductsTool(context, period, limit);
    case "get_top_customers":
      return runTopCustomersTool(context, period, limit);
    case "get_business_summary":
      return runSummaryTool(context, period);
    default:
      throw new Error(`Unsupported AI tool: ${toolName}`);
  }
}

function buildRuleBasedReply(
  intent: AiAssistantIntent,
  toolCall: AiToolExecution
): AiAssistantReply {
  return {
    intent,
    provider: "rule_based",
    content: buildRuleBasedSummary(toolCall),
    toolCalls: [toolCall],
    sourceLabel: toolCall.sourceLabel,
    href: toolCall.href,
  };
}

export async function executeAssistantRuleTool(
  context: ToolContext,
  prompt: string
): Promise<AiAssistantReply> {
  const intent = detectAssistantIntent(prompt);
  const period = inferPeriodFromPrompt(prompt);

  if (intent === "stock-risk") {
    return buildRuleBasedReply(intent, await runStockRiskTool(context));
  }
  if (intent === "top-products") {
    return buildRuleBasedReply(intent, await runTopProductsTool(context, period));
  }
  if (intent === "top-customers") {
    return buildRuleBasedReply(intent, await runTopCustomersTool(context, period));
  }
  if (intent === "summary") {
    return buildRuleBasedReply(intent, await runSummaryTool(context, period));
  }

  return {
    intent,
    provider: "rule_based",
    content:
      "Phien ban MVP hien ho tro hoi ve doanh thu, dong tien, don hang, san pham ban chay, khach hang chi tieu cao va canh bao ton kho.",
    toolCalls: [],
  };
}

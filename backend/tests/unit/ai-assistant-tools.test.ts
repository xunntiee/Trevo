import { executeAssistantRuleTool } from "@/modules/ai-assistant/ai-assistant.tools";

jest.mock("@/modules/dashboard/dashboard.service", () => ({
  getDashboardStockRiskService: jest.fn().mockResolvedValue([]),
  getDashboardSummaryService: jest.fn().mockResolvedValue({
    current: {
      revenue: 1200000,
      orderCount: 8,
      unitsSold: 21,
      processingOrders: 2,
    },
    previous: {
      revenue: 1000000,
    },
    cashflow: {
      current: {
        income: 1200000,
        expense: 350000,
        net: 850000,
      },
    },
  }),
  getDashboardTopCustomersService: jest.fn().mockResolvedValue([
    { name: "Tea Lover", revenue: 800000, orders: 3 },
  ]),
  getDashboardTopProductsService: jest.fn().mockResolvedValue([
    { name: "Matcha Signature", quantity: 12, revenue: 950000 },
  ]),
}));

describe("executeAssistantRuleTool", () => {
  const context = {
    organizationId: "org-1",
    userId: "user-1",
  };

  it("returns structured summary for revenue questions", async () => {
    const result = await executeAssistantRuleTool(
      context,
      "Doanh thu thang nay the nao?"
    );

    expect(result.provider).toBe("rule_based");
    expect(result.toolCalls).toHaveLength(1);
    expect(result.toolCalls[0]?.toolName).toBe("get_business_summary");
    expect(result.content).toContain("Tom tat");
  });

  it("returns unsupported reply for generic greeting", async () => {
    const result = await executeAssistantRuleTool(context, "hi");

    expect(result.intent).toBe("unsupported");
    expect(result.toolCalls).toHaveLength(0);
    expect(result.content).toContain("MVP");
  });
});

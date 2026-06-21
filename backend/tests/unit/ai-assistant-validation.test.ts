import {
  aiChatBodySchema,
  aiFeedbackBodySchema,
} from "@/modules/ai-assistant/ai-assistant.validation";

describe("AI assistant request validation", () => {
  it("accepts a bounded chat request", () => {
    const parsed = aiChatBodySchema.parse({
      message: "Tóm tắt doanh thu tuần này",
      pageContext: "Tổng quan:/",
    });

    expect(parsed.message).toBe("Tóm tắt doanh thu tuần này");
  });

  it("rejects a client-supplied organizationId", () => {
    expect(() =>
      aiChatBodySchema.parse({
        message: "Tóm tắt hôm nay",
        organizationId: "foreign-org",
      })
    ).toThrow();
  });

  it("rejects oversized prompts", () => {
    expect(() =>
      aiChatBodySchema.parse({
        message: "a".repeat(1_001),
      })
    ).toThrow();
  });

  it("only accepts supported feedback values", () => {
    expect(
      aiFeedbackBodySchema.parse({
        rating: "helpful",
      }).rating
    ).toBe("helpful");

    expect(() =>
      aiFeedbackBodySchema.parse({
        rating: "excellent",
      })
    ).toThrow();
  });
});

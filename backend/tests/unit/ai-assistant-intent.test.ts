import { detectAssistantIntent } from "@/modules/ai-assistant/ai-assistant.intent";

describe("AI assistant intent detection", () => {
  it.each([
    ["Sản phẩm nào sắp hết hàng?", "stock-risk"],
    ["Kiểm tra tồn kho hiện tại", "stock-risk"],
    ["Top 5 sản phẩm bán chạy tháng này", "top-products"],
    ["Khách hàng nào chi tiêu nhiều nhất?", "top-customers"],
    ["Tóm tắt dòng tiền tháng này", "summary"],
    ["Có bao nhiêu đơn đang xử lý hôm nay?", "summary"],
    ["Có bao nhiêu khách mới tuần này?", "summary"],
    ["Hãy viết cho tôi một bài quảng cáo", "unsupported"],
  ])("maps %s to %s", (prompt, expected) => {
    expect(detectAssistantIntent(prompt)).toBe(expected);
  });
});

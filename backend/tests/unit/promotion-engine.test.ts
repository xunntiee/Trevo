import {
  explainPromotionFailure,
  normalizePromotionCode,
  resolvePromotionDiscount,
} from "../../src/modules/promotion/promotion-engine";

describe("promotion engine", () => {
  it("normalizes promotion code to uppercase", () => {
    expect(normalizePromotionCode(" welcome10 ")).toBe("WELCOME10");
  });

  it("applies percentage discount with max cap", () => {
    const result = resolvePromotionDiscount(
      {
        code: "WELCOME10",
        name: "Welcome",
        discountType: "percentage",
        discountValue: 10,
        minOrderSubtotal: 0,
        maxDiscountAmount: 15000,
        startsAt: null,
        endsAt: null,
        usageLimit: null,
        usedCount: 0,
        isActive: true,
      },
      200000
    );

    expect(result).toEqual({
      ok: true,
      discountAmount: 15000,
      reason: null,
    });
  });

  it("rejects promotion when subtotal is too low", () => {
    const result = resolvePromotionDiscount(
      {
        code: "VIP50",
        name: "VIP",
        discountType: "fixed",
        discountValue: 50000,
        minOrderSubtotal: 300000,
        maxDiscountAmount: null,
        startsAt: null,
        endsAt: null,
        usageLimit: null,
        usedCount: 0,
        isActive: true,
      },
      200000
    );

    expect(result).toEqual({
      ok: false,
      discountAmount: 0,
      reason: "subtotal_too_low",
    });
    if (result.ok) {
      throw new Error("Expected subtotal_too_low result");
    }
    expect(explainPromotionFailure(result.reason)).toContain("tối thiểu");
  });

  it("rejects promotion when usage limit is exhausted", () => {
    const result = resolvePromotionDiscount(
      {
        code: "FLASH",
        name: "Flash",
        discountType: "fixed",
        discountValue: 25000,
        minOrderSubtotal: 0,
        maxDiscountAmount: null,
        startsAt: null,
        endsAt: null,
        usageLimit: 2,
        usedCount: 2,
        isActive: true,
      },
      120000
    );

    expect(result).toEqual({
      ok: false,
      discountAmount: 0,
      reason: "usage_limit_reached",
    });
  });
});

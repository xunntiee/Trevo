import {
  LOYALTY_SPEND_PER_POINT,
  calculateLoyaltyPoints,
  loyaltyTierThresholds,
  resolveLoyaltyTier,
} from "@/modules/customer/customer-loyalty";

describe("customer loyalty helpers", () => {
  it("awards one point per configured spend block", () => {
    expect(LOYALTY_SPEND_PER_POINT).toBe(10_000);
    expect(calculateLoyaltyPoints(0)).toBe(0);
    expect(calculateLoyaltyPoints(9_999)).toBe(0);
    expect(calculateLoyaltyPoints(10_000)).toBe(1);
    expect(calculateLoyaltyPoints(1_250_000)).toBe(125);
  });

  it("clamps invalid totals to zero points", () => {
    expect(calculateLoyaltyPoints(-1)).toBe(0);
    expect(calculateLoyaltyPoints(Number.NaN)).toBe(0);
  });

  it("maps points to the configured loyalty tiers", () => {
    expect(resolveLoyaltyTier(0)).toBe("Member");
    expect(resolveLoyaltyTier(99)).toBe("Member");
    expect(resolveLoyaltyTier(100)).toBe("Silver");
    expect(resolveLoyaltyTier(300)).toBe("Gold");
    expect(resolveLoyaltyTier(700)).toBe("Platinum");
  });

  it("keeps loyalty thresholds ordered from highest to lowest", () => {
    expect(loyaltyTierThresholds.map((rule) => rule.tier)).toEqual([
      "Platinum",
      "Gold",
      "Silver",
      "Member",
    ]);
  });
});

import {
  getQuantityRuleError,
  resolveEffectiveSellingPrice,
  resolvePriceSource,
} from "@/modules/product/product-pricing";

const baseProduct = {
  salePrice: 120_000,
  currentSellingPrice: 135_000,
  promoPrice: 99_000,
  promoStartAt: new Date("2026-05-01T00:00:00.000Z"),
  promoEndAt: new Date("2026-05-31T23:59:59.000Z"),
  minOrderQty: 2,
  maxOrderQty: 10,
  orderQtyStep: 2,
};

describe("product pricing helpers", () => {
  it("uses promo pricing while the promo window is active", () => {
    const at = new Date("2026-05-15T12:00:00.000Z");

    expect(resolveEffectiveSellingPrice(baseProduct, at)).toBe(99_000);
    expect(resolvePriceSource(baseProduct, at)).toBe("promo_price");
  });

  it("falls back to current selling price when promo is inactive", () => {
    const at = new Date("2026-06-10T12:00:00.000Z");

    expect(resolveEffectiveSellingPrice(baseProduct, at)).toBe(135_000);
    expect(resolvePriceSource(baseProduct, at)).toBe("current_selling_price");
  });

  it("falls back to sale price when no current override exists", () => {
    const at = new Date("2026-06-10T12:00:00.000Z");
    const product = {
      ...baseProduct,
      currentSellingPrice: 0,
      promoPrice: null,
      promoStartAt: null,
      promoEndAt: null,
    };

    expect(resolveEffectiveSellingPrice(product, at)).toBe(120_000);
    expect(resolvePriceSource(product, at)).toBe("sale_price");
  });

  it("validates min, max, and step quantity rules", () => {
    expect(getQuantityRuleError(baseProduct, 1)).toBe("Minimum order quantity is 2");
    expect(getQuantityRuleError(baseProduct, 12)).toBe("Maximum order quantity is 10");
    expect(getQuantityRuleError(baseProduct, 3)).toBe(
      "Quantity must follow the configured step of 2 starting from 2"
    );
    expect(getQuantityRuleError(baseProduct, 6)).toBeNull();
  });
});

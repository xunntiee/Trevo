import { describe, expect, it } from "vitest";

import {
  getCustomerLabel,
  parseAuditPayload,
  parseDeliveryInfo,
  statusBadgeClass,
} from "@/lib/order-ui";

describe("order-ui helpers", () => {
  it("returns the expected status badge styles", () => {
    expect(statusBadgeClass("paid")).toContain("emerald");
    expect(statusBadgeClass("returned")).toContain("red");
    expect(statusBadgeClass("shipping")).toContain("blue");
    expect(statusBadgeClass("pending")).toContain("amber");
  });

  it("parses delivery info JSON safely", () => {
    expect(parseDeliveryInfo(null)).toBeNull();
    expect(parseDeliveryInfo("{invalid json}")).toBeNull();
    expect(
      parseDeliveryInfo(
        JSON.stringify({
          recipientName: "Tran Van A",
          customerName: "Nguyen Van B",
        })
      )
    ).toEqual({
      recipientName: "Tran Van A",
      customerName: "Nguyen Van B",
    });
  });

  it("resolves the customer label with the correct fallback priority", () => {
    expect(
      getCustomerLabel({
        customer: { name: "Khach VIP" },
        deliveryInfo: JSON.stringify({
          customerName: "Ten giao hang",
          recipientName: "Nguoi nhan",
        }),
      })
    ).toBe("Khach VIP");

    expect(
      getCustomerLabel({
        customer: null,
        deliveryInfo: JSON.stringify({
          customerName: "Ten giao hang",
          recipientName: "Nguoi nhan",
        }),
      })
    ).toBe("Ten giao hang");

    expect(
      getCustomerLabel({
        customer: null,
        deliveryInfo: JSON.stringify({
          recipientName: "Nguoi nhan",
        }),
      })
    ).toBe("Nguoi nhan");

    expect(
      getCustomerLabel({
        customer: null,
        deliveryInfo: null,
      })
    ).toBe("Khach le");
  });

  it("parses audit payload JSON safely", () => {
    expect(parseAuditPayload(null)).toBeNull();
    expect(parseAuditPayload("not-json")).toBeNull();
    expect(parseAuditPayload('{"orderId":"ord_123"}')).toEqual({ orderId: "ord_123" });
  });
});

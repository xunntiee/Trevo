import {
  buildVnpayPaymentUrl,
  isVnpayPaymentSuccess,
  sanitizeVnpayOrderInfo,
  verifyVnpayResponse,
} from "@/lib/vnpay";

describe("vnpay helpers", () => {
  it("builds a signed payment URL and verifies it", () => {
    const built = buildVnpayPaymentUrl({
      tmnCode: "TESTTMN",
      hashSecret: "test-secret",
      paymentUrl: "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
      returnUrl: "https://example.com/api/public/payments/vnpay-return",
      txnRef: "VNP1234567890",
      amount: 125000,
      ipAddr: "127.0.0.1",
      locale: "vn",
      orderInfo: "Thanh toán đơn hàng thử nghiệm",
      orderType: "other",
      now: new Date("2026-06-01T12:00:00.000Z"),
      expireMinutes: 15,
    });

    const url = new URL(built.paymentUrl);
    const verified = verifyVnpayResponse(
      Object.fromEntries(url.searchParams.entries()),
      "test-secret"
    );

    expect(verified.isValid).toBe(true);
    expect(verified.params.vnp_TmnCode).toBe("TESTTMN");
    expect(verified.params.vnp_TxnRef).toBe("VNP1234567890");
    expect(verified.params.vnp_Amount).toBe("12500000");
  });

  it("sanitizes order info to ASCII-safe text", () => {
    expect(sanitizeVnpayOrderInfo("Thanh toán đơn hàng #ĐH-01 / điện tử")).toBe(
      "Thanh toan don hang DH-01 dien tu"
    );
  });

  it("recognizes successful and failed VNPay result codes", () => {
    expect(
      isVnpayPaymentSuccess({
        vnp_ResponseCode: "00",
        vnp_TransactionStatus: "00",
      })
    ).toBe(true);

    expect(
      isVnpayPaymentSuccess({
        vnp_ResponseCode: "24",
        vnp_TransactionStatus: "02",
      })
    ).toBe(false);
  });
});

import { randomUUID } from "node:crypto";
import { env } from "../../config/env";
import { HttpError } from "../http-error";
import {
  buildVnpayPaymentUrl,
  sanitizeVnpayOrderInfo,
  type VnpayLocale,
} from "../vnpay";

// Shared VNPay gateway helpers consumed by both the internal POS payment flow
// (modules/order) and the public storefront flow (modules/public-order). Keeping
// them in one place avoids the silent drift between two parallel VNPay configs.

export type VnpayConfig = {
  tmnCode: string;
  hashSecret: string;
  paymentUrl: string;
  returnUrl: string;
  orderType: string;
  locale: VnpayLocale;
};

export type VnpayFlow = "internal" | "public";

export function getVnpayConfig(flow: VnpayFlow): VnpayConfig {
  if (!env.VNPAY_TMN_CODE || !env.VNPAY_HASH_SECRET) {
    throw new HttpError(
      400,
      "VNPAY chưa được cấu hình. Vui lòng thiết lập VNPAY_TMN_CODE và VNPAY_HASH_SECRET."
    );
  }

  return {
    tmnCode: env.VNPAY_TMN_CODE,
    hashSecret: env.VNPAY_HASH_SECRET,
    paymentUrl: env.VNPAY_PAYMENT_URL,
    returnUrl:
      env.VNPAY_RETURN_URL ??
      `${env.APP_BASE_URL.replace(/\/$/, "")}/api/public/payments/vnpay-return`,
    orderType: env.VNPAY_ORDER_TYPE,
    locale: env.VNPAY_LOCALE,
  };
}

export function generateProviderTransactionId() {
  const compactId = `${Date.now()}${randomUUID()
    .replace(/-/g, "")
    .slice(0, 12)
    .toUpperCase()}`;
  return `VNP${compactId}`.slice(0, 64);
}

export function resolveClientIp(rawIp?: string) {
  const fallback = "127.0.0.1";
  if (!rawIp) {
    return fallback;
  }

  const normalized = rawIp.split(",")[0]?.trim().replace(/^::ffff:/, "");
  return normalized || fallback;
}

export function buildVnpayRedirectUrl(input: {
  flow: VnpayFlow;
  providerTransactionId: string;
  orderNumber: string;
  total: number;
  clientIp?: string;
  expireMinutes: number;
}) {
  const config = getVnpayConfig(input.flow);

  return buildVnpayPaymentUrl({
    tmnCode: config.tmnCode,
    hashSecret: config.hashSecret,
    paymentUrl: config.paymentUrl,
    returnUrl: config.returnUrl,
    txnRef: input.providerTransactionId,
    amount: input.total,
    ipAddr: resolveClientIp(input.clientIp),
    locale: config.locale,
    orderInfo: sanitizeVnpayOrderInfo(`Thanh toan ${input.orderNumber}`),
    orderType: config.orderType,
    expireMinutes: input.expireMinutes,
  }).paymentUrl;
}

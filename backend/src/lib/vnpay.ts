import { createHmac } from "node:crypto";

export type VnpayLocale = "vn" | "en";

type VnpayRawQuery = Record<string, string | string[] | undefined>;
type VnpayParams = Record<string, string>;

const VNPAY_TIMEZONE = "Asia/Ho_Chi_Minh";

function encodeVnpayValue(value: string) {
  return encodeURIComponent(value).replace(/%20/g, "+");
}

function sortVnpayParams(params: VnpayParams) {
  return Object.keys(params)
    .sort()
    .reduce<VnpayParams>((sorted, key) => {
      sorted[key] = params[key] ?? "";
      return sorted;
    }, {});
}

function buildVnpayQueryString(params: VnpayParams) {
  return Object.entries(sortVnpayParams(params))
    .map(([key, value]) => `${encodeVnpayValue(key)}=${encodeVnpayValue(value)}`)
    .join("&");
}

function getDatePart(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes) {
  return parts.find((part) => part.type === type)?.value ?? "";
}

export function formatVnpayDate(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: VNPAY_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  return [
    getDatePart(parts, "year"),
    getDatePart(parts, "month"),
    getDatePart(parts, "day"),
    getDatePart(parts, "hour"),
    getDatePart(parts, "minute"),
    getDatePart(parts, "second"),
  ].join("");
}

export function sanitizeVnpayOrderInfo(value: string) {
  const normalized = value
    .replace(/Đ/g, "D")
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 :.-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // VNPay yêu cầu order_info không dấu / ASCII-only — đây là chuỗi đã được
  // sanitize từ tiếng Việt có dấu sang không dấu, KHÔNG sửa thành có dấu.
  return (normalized || "Thanh toan don hang").slice(0, 255);
}

export function signVnpayParams(params: VnpayParams, hashSecret: string) {
  return createHmac("sha512", hashSecret)
    .update(buildVnpayQueryString(params), "utf8")
    .digest("hex");
}

export function buildVnpayPaymentUrl(input: {
  tmnCode: string;
  hashSecret: string;
  paymentUrl: string;
  returnUrl: string;
  txnRef: string;
  amount: number;
  ipAddr: string;
  locale?: VnpayLocale;
  orderInfo: string;
  orderType: string;
  now?: Date;
  expireMinutes?: number;
}) {
  const now = input.now ?? new Date();
  const expireAt = new Date(now.getTime() + (input.expireMinutes ?? 15) * 60 * 1000);
  const params: VnpayParams = {
    vnp_Version: "2.1.0",
    vnp_Command: "pay",
    vnp_TmnCode: input.tmnCode,
    vnp_Amount: String(Math.round(input.amount * 100)),
    vnp_CreateDate: formatVnpayDate(now),
    vnp_CurrCode: "VND",
    vnp_IpAddr: input.ipAddr,
    vnp_Locale: input.locale ?? "vn",
    vnp_OrderInfo: sanitizeVnpayOrderInfo(input.orderInfo),
    vnp_OrderType: input.orderType,
    vnp_ReturnUrl: input.returnUrl,
    vnp_TxnRef: input.txnRef,
    vnp_ExpireDate: formatVnpayDate(expireAt),
  };

  const secureHash = signVnpayParams(params, input.hashSecret);
  const signedParams = {
    ...params,
    vnp_SecureHash: secureHash,
  };

  return {
    paymentUrl: `${input.paymentUrl}?${buildVnpayQueryString(signedParams)}`,
    params: signedParams,
  };
}

export function normalizeVnpayQuery(rawQuery: VnpayRawQuery) {
  return Object.entries(rawQuery).reduce<VnpayParams>((normalized, [key, value]) => {
    if (typeof value === "string") {
      normalized[key] = value;
      return normalized;
    }

    if (Array.isArray(value) && value.length > 0) {
      normalized[key] = value[0] ?? "";
    }

    return normalized;
  }, {});
}

export function verifyVnpayResponse(query: VnpayRawQuery, hashSecret: string) {
  const params = normalizeVnpayQuery(query);
  const secureHash = params.vnp_SecureHash ?? "";
  const signFields = { ...params };

  delete signFields.vnp_SecureHash;
  delete signFields.vnp_SecureHashType;

  const expectedHash = signVnpayParams(signFields, hashSecret);

  return {
    params,
    secureHash,
    expectedHash,
    isValid:
      secureHash.length > 0 &&
      secureHash.toLowerCase() === expectedHash.toLowerCase(),
  };
}

export function isVnpayPaymentSuccess(params: Record<string, string>) {
  return (
    params.vnp_ResponseCode === "00" &&
    (params.vnp_TransactionStatus ? params.vnp_TransactionStatus === "00" : true)
  );
}

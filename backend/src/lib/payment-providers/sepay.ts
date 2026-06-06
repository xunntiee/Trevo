import { randomUUID } from "node:crypto";
import { env } from "../../config/env";
import { HttpError } from "../http-error";

export type SepayConfig = {
  bankCode: string;
  bankAccount: string;
  accountName?: string;
  qrTemplate: string;
  webhookApiKey?: string;
};

export function getSepayConfig(): SepayConfig {
  if (!env.SEPAY_BANK_CODE || !env.SEPAY_BANK_ACCOUNT) {
    throw new HttpError(
      400,
      "SePay chưa được cấu hình. Vui lòng thiết lập SEPAY_BANK_CODE và SEPAY_BANK_ACCOUNT."
    );
  }

  return {
    bankCode: env.SEPAY_BANK_CODE,
    bankAccount: env.SEPAY_BANK_ACCOUNT,
    accountName: env.SEPAY_ACCOUNT_NAME,
    qrTemplate: env.SEPAY_QR_TEMPLATE,
    webhookApiKey: env.SEPAY_WEBHOOK_API_KEY,
  };
}

export function generateProviderTransactionId() {
  const suffix = randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
  return `SPY${Date.now()}${suffix}`.slice(0, 30);
}

export function buildSepayQrImageUrl(input: {
  amount: number;
  transferContent: string;
}) {
  const config = getSepayConfig();
  const url = new URL("https://qr.sepay.vn/img");
  url.searchParams.set("bank", config.bankCode);
  url.searchParams.set("acc", config.bankAccount);
  url.searchParams.set("amount", String(Math.round(input.amount)));
  url.searchParams.set("des", input.transferContent);
  url.searchParams.set("template", config.qrTemplate);
  if (config.accountName) {
    url.searchParams.set("name", config.accountName);
  }
  return url.toString();
}

export function verifySepayWebhook(headers: Record<string, unknown>) {
  const config = getSepayConfig();
  if (!config.webhookApiKey) {
    return true;
  }

  const headerValue = headers.authorization;
  const normalized =
    typeof headerValue === "string"
      ? headerValue.trim()
      : Array.isArray(headerValue)
        ? (headerValue[0] ?? "").trim()
        : "";

  if (!normalized) {
    return false;
  }

  return (
    normalized === config.webhookApiKey ||
    normalized === `Apikey ${config.webhookApiKey}` ||
    normalized === `Bearer ${config.webhookApiKey}`
  );
}

export function extractSepayProviderTransactionId(input: {
  code?: unknown;
  content?: unknown;
}) {
  if (typeof input.code === "string" && input.code.trim().length > 0) {
    return input.code.trim();
  }

  if (typeof input.content === "string" && input.content.trim().length > 0) {
    const match = input.content.match(/SPY[0-9A-Z]+/);
    return match?.[0] ?? input.content.trim();
  }

  return "";
}

export function parseSepayTransferAmount(value: unknown) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : NaN;
  }

  if (typeof value === "string") {
    const normalized = value.replace(/[^\d.-]/g, "");
    return Number.parseFloat(normalized);
  }

  return NaN;
}

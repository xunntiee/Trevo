import { randomUUID } from "node:crypto";
import { env } from "../../config/env";
import { HttpError } from "../http-error";
import { parseOrganizationMetadata } from "../organization-metadata";

export type SepayConfig = {
  bankCode: string;
  bankAccount: string;
  accountName?: string;
  qrTemplate: string;
  webhookApiKey?: string;
};

export function getSepayConfig(input?: {
  organizationMetadata?: unknown;
}): SepayConfig {
  const paymentConfig = parseOrganizationMetadata(input?.organizationMetadata).payment;
  const bankCode = paymentConfig.bankCode || env.SEPAY_BANK_CODE;
  const bankAccount = paymentConfig.bankAccount || env.SEPAY_BANK_ACCOUNT;
  const accountName = paymentConfig.accountName || env.SEPAY_ACCOUNT_NAME;
  const qrTemplate = paymentConfig.qrTemplate || env.SEPAY_QR_TEMPLATE;
  const webhookApiKey = paymentConfig.webhookSecret || env.SEPAY_WEBHOOK_API_KEY;

  if (!bankCode || !bankAccount) {
    throw new HttpError(
      400,
      "SePay chua duoc cau hinh. Vui long thiet lap tai khoan nhan tien cho workspace hoac cau hinh SEPAY_BANK_CODE va SEPAY_BANK_ACCOUNT."
    );
  }

  return {
    bankCode,
    bankAccount,
    accountName,
    qrTemplate,
    webhookApiKey,
  };
}

export function generateProviderTransactionId() {
  const suffix = randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
  return `SPY${Date.now()}${suffix}`.slice(0, 30);
}

export function buildSepayQrImageUrl(input: {
  amount: number;
  transferContent: string;
  organizationMetadata?: unknown;
}) {
  const config = getSepayConfig({
    organizationMetadata: input.organizationMetadata,
  });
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

export function verifySepayWebhook(
  headers: Record<string, unknown>,
  input?: {
    organizationMetadata?: unknown;
  }
) {
  const config = getSepayConfig({
    organizationMetadata: input?.organizationMetadata,
  });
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

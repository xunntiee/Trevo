import { HttpError } from "../http-error";
import { confirmKnownPaymentByProviderTransactionService } from "../payment-confirm";
import {
  extractSepayProviderTransactionId,
  parseSepayTransferAmount,
  verifySepayWebhook,
} from "./sepay";

type SepayWebhookPayload = {
  id?: string | number;
  gateway?: string;
  transferType?: string;
  transferAmount?: string | number;
  content?: string;
  code?: string;
  referenceCode?: string;
};

export async function handleSepayWebhookService(input: {
  headers: Record<string, unknown>;
  body: SepayWebhookPayload;
}) {
  if (!verifySepayWebhook(input.headers)) {
    throw new HttpError(401, "SePay webhook không hợp lệ.");
  }

  const providerTransactionId = extractSepayProviderTransactionId({
    code: input.body.code,
    content: input.body.content,
  });

  if (!providerTransactionId) {
    return {
      success: true,
      ignored: true,
      reason: "missing_payment_code",
    };
  }

  const transferType = input.body.transferType?.toLowerCase().trim();
  if (transferType && transferType !== "in") {
    return {
      success: true,
      ignored: true,
      reason: "unsupported_transfer_type",
    };
  }

  const transferAmount = parseSepayTransferAmount(input.body.transferAmount);
  if (!Number.isFinite(transferAmount) || transferAmount <= 0) {
    throw new HttpError(400, "Số tiền từ SePay không hợp lệ.");
  }

  try {
    const confirmed = await confirmKnownPaymentByProviderTransactionService({
      provider: "sepay",
      providerTransactionId,
      status: "paid",
      callbackPayload: {
        source: "sepay_webhook",
        payload: input.body,
      },
    });

    return {
      success: true,
      providerTransactionId,
      paymentStatus: confirmed.paymentStatus,
    };
  } catch (error) {
    if (error instanceof HttpError && error.statusCode === 404) {
      return {
        success: true,
        ignored: true,
        reason: "unknown_payment_code",
        providerTransactionId,
      };
    }

    throw error;
  }
}

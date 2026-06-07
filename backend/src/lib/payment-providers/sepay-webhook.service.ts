import { eq } from "drizzle-orm";
import { db } from "../../db";
import { organization } from "../../db/schema";
import { HttpError } from "../http-error";
import { confirmKnownPaymentByProviderTransactionService } from "../payment-confirm";
import {
  extractSepayProviderTransactionId,
  getSepayConfig,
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
  accountNumber?: string;
};

export async function handleSepayWebhookService(input: {
  headers: Record<string, unknown>;
  body: SepayWebhookPayload;
  organizationId?: string;
}) {
  const organizationRecord = input.organizationId
    ? await db.query.organization.findFirst({
        where: eq(organization.id, input.organizationId),
        columns: {
          id: true,
          metadata: true,
        },
      })
    : null;

  if (input.organizationId && !organizationRecord) {
    throw new HttpError(404, "Workspace khong ton tai.");
  }

  if (
    !verifySepayWebhook(input.headers, {
      organizationMetadata: organizationRecord?.metadata,
    })
  ) {
    throw new HttpError(401, "SePay webhook khong hop le.");
  }

  const sepayConfig = getSepayConfig({
    organizationMetadata: organizationRecord?.metadata,
  });

  if (
    typeof input.body.accountNumber === "string" &&
    input.body.accountNumber.trim().length > 0 &&
    input.body.accountNumber.trim() !== sepayConfig.bankAccount
  ) {
    return {
      success: true,
      ignored: true,
      reason: "bank_account_mismatch",
    };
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
    throw new HttpError(400, "So tien tu SePay khong hop le.");
  }

  try {
    const confirmed = await confirmKnownPaymentByProviderTransactionService({
      provider: "sepay",
      providerTransactionId,
      status: "paid",
      expectedOrganizationId: organizationRecord?.id,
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

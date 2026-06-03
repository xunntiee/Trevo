import { env } from "../../config/env";
import { HttpError } from "../http-error";
import {
  isVnpayPaymentSuccess,
  verifyVnpayResponse,
} from "../vnpay";
import { getVnpayConfig } from "./vnpay.gateway";
import {
  buildInternalOrderFrontendUrl,
  confirmInternalOrderPaymentByProviderTransactionService,
  getInternalOrderPaymentRedirectContext,
} from "../../modules/order/order.payment.service";
import {
  buildPublicOrderFrontendUrl,
  VNPAY_PAYMENT_PROVIDER,
} from "../../modules/public-order/public-order.shared";
import {
  confirmPublicPaymentByProviderTransactionService,
  getPublicPaymentRedirectContext,
  getPublicPaymentTransactionByProviderTransactionId,
} from "../../modules/public-order/public-order.payment.service";
import { type PublicPaymentProvider } from "../organization-metadata";

type PaymentCallbackStatus = "paid" | "failed";

type VnpayRedirectContext =
  | {
      kind: "public";
      paymentTx: NonNullable<
        Awaited<ReturnType<typeof getPublicPaymentTransactionByProviderTransactionId>>
      >;
      orgSlug: string;
      orderId: string;
      paymentStatus: string;
    }
  | {
      kind: "internal";
      paymentTx: NonNullable<
        Awaited<ReturnType<typeof getPublicPaymentTransactionByProviderTransactionId>>
      >;
      orderId: string;
      orderNumber: string;
      paymentStatus: string;
    };

async function getVnpayRedirectContext(
  providerTransactionId: string,
  provider: PublicPaymentProvider
): Promise<VnpayRedirectContext | null> {
  const paymentTx = await getPublicPaymentTransactionByProviderTransactionId(
    provider,
    providerTransactionId
  );

  if (!paymentTx) {
    return null;
  }

  const publicContext = await getPublicPaymentRedirectContext(
    providerTransactionId,
    provider
  );
  if (publicContext) {
    return {
      kind: "public",
      paymentTx,
      orgSlug: publicContext.orgSlug,
      orderId: publicContext.orderId,
      paymentStatus: publicContext.paymentStatus,
    };
  }

  const internalContext =
    await getInternalOrderPaymentRedirectContext(providerTransactionId);
  if (!internalContext) {
    return null;
  }

  return {
    kind: "internal",
    paymentTx,
    orderId: internalContext.orderId,
    orderNumber: internalContext.orderNumber,
    paymentStatus: internalContext.paymentStatus,
  };
}

function buildVnpayFrontendRedirectUrl(input: {
  context: VnpayRedirectContext;
  paymentStatus: "paid" | "failed";
  responseCode?: string;
  transactionStatus?: string;
  message?: string;
}) {
  if (input.context.kind === "public") {
    return buildPublicOrderFrontendUrl({
      orgSlug: input.context.orgSlug,
      orderId: input.context.orderId,
      paymentStatus: input.paymentStatus,
      provider: VNPAY_PAYMENT_PROVIDER,
      responseCode: input.responseCode,
      transactionStatus: input.transactionStatus,
      message: input.message,
    });
  }

  return buildInternalOrderFrontendUrl({
    orderId: input.context.orderId,
    paymentStatus: input.paymentStatus,
    responseCode: input.responseCode,
    transactionStatus: input.transactionStatus,
    message: input.message,
  });
}

async function confirmVnpayPaymentByProviderTransactionService(input: {
  context: VnpayRedirectContext;
  providerTransactionId: string;
  status: PaymentCallbackStatus;
  callbackPayload?: unknown;
}) {
  if (input.context.kind === "public") {
    return confirmPublicPaymentByProviderTransactionService({
      provider: VNPAY_PAYMENT_PROVIDER,
      providerTransactionId: input.providerTransactionId,
      status: input.status,
      callbackPayload: input.callbackPayload,
    });
  }

  return confirmInternalOrderPaymentByProviderTransactionService({
    providerTransactionId: input.providerTransactionId,
    status: input.status,
    callbackPayload: input.callbackPayload,
  });
}

export async function handleVnpayReturnService(
  query: Record<string, string | string[] | undefined>
) {
  const fallbackUrl = new URL(env.FRONTEND_BASE_URL.replace(/\/$/, ""));
  const rawTxnRef =
    typeof query.vnp_TxnRef === "string"
      ? query.vnp_TxnRef
      : Array.isArray(query.vnp_TxnRef)
        ? (query.vnp_TxnRef[0] ?? "")
        : "";

  const redirectContext = rawTxnRef
    ? await getVnpayRedirectContext(rawTxnRef, VNPAY_PAYMENT_PROVIDER)
    : null;
  const verified = verifyVnpayResponse(query, getVnpayConfig("public").hashSecret);

  if (!verified.isValid) {
    if (redirectContext) {
      return buildVnpayFrontendRedirectUrl({
        context: redirectContext,
        paymentStatus: "failed",
        message: "Chu ky VNPAY khong hop le.",
      });
    }

    fallbackUrl.searchParams.set("paymentStatus", "failed");
    fallbackUrl.searchParams.set("paymentProvider", VNPAY_PAYMENT_PROVIDER);
    fallbackUrl.searchParams.set("paymentMessage", "Chu ky VNPAY khong hop le.");
    return fallbackUrl.toString();
  }

  const providerTransactionId = verified.params.vnp_TxnRef ?? "";
  const context =
    redirectContext ??
    (providerTransactionId
      ? await getVnpayRedirectContext(providerTransactionId, VNPAY_PAYMENT_PROVIDER)
      : null);

  if (!context) {
    fallbackUrl.searchParams.set("paymentStatus", "failed");
    fallbackUrl.searchParams.set("paymentProvider", VNPAY_PAYMENT_PROVIDER);
    fallbackUrl.searchParams.set("paymentMessage", "Khong tim thay giao dich thanh toan.");
    return fallbackUrl.toString();
  }

  const expectedAmount = Math.round(context.paymentTx.amount * 100);
  const receivedAmount = Number.parseInt(verified.params.vnp_Amount ?? "0", 10);

  if (!Number.isFinite(receivedAmount) || receivedAmount !== expectedAmount) {
    return buildVnpayFrontendRedirectUrl({
      context,
      paymentStatus: "failed",
      responseCode: verified.params.vnp_ResponseCode,
      transactionStatus: verified.params.vnp_TransactionStatus,
      message: "So tien VNPAY khong khop voi don hang.",
    });
  }

  const status: PaymentCallbackStatus = isVnpayPaymentSuccess(verified.params)
    ? "paid"
    : "failed";

  try {
    await confirmVnpayPaymentByProviderTransactionService({
      context,
      providerTransactionId,
      status,
      callbackPayload: {
        source: "vnpay_return",
        params: verified.params,
      },
    });
  } catch (error) {
    if (!(error instanceof HttpError) || error.statusCode !== 409) {
      throw error;
    }
  }

  return buildVnpayFrontendRedirectUrl({
    context,
    paymentStatus: status === "paid" ? "paid" : "failed",
    responseCode: verified.params.vnp_ResponseCode,
    transactionStatus: verified.params.vnp_TransactionStatus,
    message:
      status === "paid"
        ? "Thanh toan VNPAY thanh cong."
        : "Thanh toan VNPAY khong thanh cong.",
  });
}

export async function handleVnpayIpnService(
  query: Record<string, string | string[] | undefined>
) {
  const verified = verifyVnpayResponse(query, getVnpayConfig("public").hashSecret);
  if (!verified.isValid) {
    return {
      RspCode: "97",
      Message: "Invalid signature",
    };
  }

  const providerTransactionId = verified.params.vnp_TxnRef ?? "";
  if (!providerTransactionId) {
    return {
      RspCode: "01",
      Message: "Order not found",
    };
  }

  const paymentTx = await getPublicPaymentTransactionByProviderTransactionId(
    VNPAY_PAYMENT_PROVIDER,
    providerTransactionId
  );
  if (!paymentTx) {
    return {
      RspCode: "01",
      Message: "Order not found",
    };
  }

  const expectedAmount = Math.round(paymentTx.amount * 100);
  const receivedAmount = Number.parseInt(verified.params.vnp_Amount ?? "0", 10);
  if (!Number.isFinite(receivedAmount) || receivedAmount !== expectedAmount) {
    return {
      RspCode: "04",
      Message: "Invalid amount",
    };
  }

  if (paymentTx.status !== "pending") {
    return {
      RspCode: "02",
      Message: "Order already confirmed",
    };
  }

  const status: PaymentCallbackStatus = isVnpayPaymentSuccess(verified.params)
    ? "paid"
    : "failed";
  const redirectContext = await getVnpayRedirectContext(
    providerTransactionId,
    VNPAY_PAYMENT_PROVIDER
  );

  if (!redirectContext) {
    return {
      RspCode: "01",
      Message: "Order not found",
    };
  }

  try {
    await confirmVnpayPaymentByProviderTransactionService({
      context: redirectContext,
      providerTransactionId,
      status,
      callbackPayload: {
        source: "vnpay_ipn",
        params: verified.params,
      },
    });

    return {
      RspCode: "00",
      Message: "Confirm success",
    };
  } catch (error) {
    if (error instanceof HttpError && error.statusCode === 409) {
      return {
        RspCode: "02",
        Message: "Order already confirmed",
      };
    }

    return {
      RspCode: "99",
      Message: "Unknown error",
    };
  }
}

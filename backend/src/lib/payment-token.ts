import { createHmac } from "node:crypto";
import { HttpError } from "./http-error";

export type PaymentTokenPayload = {
  organizationId: string;
  orderId: string;
  provider: string;
  providerTransactionId: string;
  exp: number;
};

function toBase64Url(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function fromBase64Url(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function signPayload(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function buildPaymentToken(payload: PaymentTokenPayload, secret: string) {
  const payloadBase64 = toBase64Url(JSON.stringify(payload));
  const signature = signPayload(payloadBase64, secret);
  return `${payloadBase64}.${signature}`;
}

export function verifyPaymentToken(token: string, secret: string): PaymentTokenPayload {
  const [payloadBase64, signature] = token.split(".");
  if (!payloadBase64 || !signature) {
    throw new HttpError(400, "Invalid payment token");
  }

  const expectedSignature = signPayload(payloadBase64, secret);
  if (signature !== expectedSignature) {
    throw new HttpError(401, "Payment token signature is invalid");
  }

  let payload: PaymentTokenPayload;
  try {
    payload = JSON.parse(fromBase64Url(payloadBase64)) as PaymentTokenPayload;
  } catch {
    throw new HttpError(400, "Invalid payment token payload");
  }

  if (
    !payload.organizationId ||
    !payload.orderId ||
    !payload.provider ||
    !payload.providerTransactionId ||
    typeof payload.exp !== "number"
  ) {
    throw new HttpError(400, "Invalid payment token payload");
  }

  if (payload.exp < Date.now()) {
    throw new HttpError(401, "Payment token has expired");
  }

  return payload;
}

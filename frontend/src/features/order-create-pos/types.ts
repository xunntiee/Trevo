import type { Promotion } from "@/lib/api-client";

export type PosLine = {
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
};

export type PosGatewayPaymentState = {
  orderId: string;
  orderNumber: string;
  total: number;
  paymentUrl: string | null;
  paymentQrUrl: string | null;
  transferContent: string | null;
  bankCode: string | null;
  bankAccount: string | null;
  accountName: string | null;
};

export type PromotionPreview =
  | { applicable: true; discountAmount: number; message: string | null }
  | { applicable: false; discountAmount: 0; message: string };

export type PosPaymentStatus = "pending" | "paid";

export type PosGatewayPaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "refunded";

export type PosPromotion = Promotion;

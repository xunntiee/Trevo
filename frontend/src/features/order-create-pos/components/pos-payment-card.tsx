import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getApiErrorMessage, type Promotion } from "@/lib/api-client";
import type { PosPaymentStatus, PromotionPreview } from "../types";

type PosPaymentCardProps = {
  paymentMethod: string;
  onPaymentMethodChange: (value: string) => void;
  paymentStatus: PosPaymentStatus;
  onPaymentStatusChange: (value: PosPaymentStatus) => void;
  promotionCode: string;
  onPromotionCodeChange: (value: string) => void;
  promotions: Promotion[];
  selectedPromotion: Promotion | null;
  promotionPreview: PromotionPreview | null;
  effectiveManualDiscount: number;
  onDiscountAmountChange: (value: number) => void;
  shippingFee: number;
  onShippingFeeChange: (value: number) => void;
  notes: string;
  onNotesChange: (value: string) => void;
  fieldErrors: Record<string, string>;
  promotionsError?: unknown;
};

export function PosPaymentCard({
  paymentMethod,
  onPaymentMethodChange,
  paymentStatus,
  onPaymentStatusChange,
  promotionCode,
  onPromotionCodeChange,
  promotions,
  selectedPromotion,
  promotionPreview,
  effectiveManualDiscount,
  onDiscountAmountChange,
  shippingFee,
  onShippingFeeChange,
  notes,
  onNotesChange,
  fieldErrors,
  promotionsError,
}: PosPaymentCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Thanh toán</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-2">
          <Label>Phương thức thanh toán</Label>
          <Select value={paymentMethod} onValueChange={onPaymentMethodChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cash">Tiền mặt</SelectItem>
              <SelectItem value="gateway">Cổng thanh toán</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Trạng thái thanh toán</Label>
          <Select
            value={paymentStatus}
            onValueChange={(value) => onPaymentStatusChange(value as PosPaymentStatus)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">Chờ xử lý</SelectItem>
              <SelectItem value="paid">Đã thanh toán</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Khuyến mãi theo mã</Label>
          <Select value={promotionCode} onValueChange={onPromotionCodeChange}>
            <SelectTrigger>
              <SelectValue placeholder="Chọn mã khuyến mãi" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Không áp dụng mã</SelectItem>
              {promotions.map((promotion) => (
                <SelectItem key={promotion.id} value={promotion.code}>
                  {promotion.code} - {promotion.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedPromotion ? (
            <p className="text-xs text-muted-foreground">
              {promotionPreview?.message ?? selectedPromotion.name}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Chọn một mã để Trevo tự tính giảm giá theo đơn.
            </p>
          )}
          {fieldErrors.promotionCode ? (
            <p className="text-xs text-destructive">{fieldErrors.promotionCode}</p>
          ) : null}
          {promotionsError ? (
            <p className="text-xs text-destructive">{getApiErrorMessage(promotionsError)}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="discount">Giảm giá</Label>
          <Input
            id="discount"
            type="number"
            min={0}
            value={effectiveManualDiscount}
            disabled={promotionCode !== "none"}
            onChange={(event) => {
              const value = Number.parseInt(event.target.value, 10);
              onDiscountAmountChange(Number.isFinite(value) ? Math.max(0, value) : 0);
            }}
          />
          {promotionCode !== "none" ? (
            <p className="text-xs text-muted-foreground">
              Giảm giá thủ công bị khóa khi đang áp dụng mã khuyến mãi.
            </p>
          ) : null}
          {fieldErrors.discountAmount ? (
            <p className="text-xs text-destructive">{fieldErrors.discountAmount}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="shipping-fee">Phí giao hàng</Label>
          <Input
            id="shipping-fee"
            type="number"
            min={0}
            value={shippingFee}
            onChange={(event) => {
              const value = Number.parseInt(event.target.value, 10);
              onShippingFeeChange(Number.isFinite(value) ? Math.max(0, value) : 0);
            }}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="order-notes">Ghi chú</Label>
          <Textarea
            id="order-notes"
            value={notes}
            onChange={(event) => onNotesChange(event.target.value)}
            placeholder="Nhập ghi chú cho đơn hàng"
          />
        </div>
      </CardContent>
    </Card>
  );
}

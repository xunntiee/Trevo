import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type PosDeliveryCardProps = {
  recipientName: string;
  onRecipientNameChange: (value: string) => void;
  recipientPhone: string;
  onRecipientPhoneChange: (value: string) => void;
  recipientAddress: string;
  onRecipientAddressChange: (value: string) => void;
  expectedDeliveryDate: string;
  onExpectedDeliveryDateChange: (value: string) => void;
  expectedDeliveryTime: string;
  onExpectedDeliveryTimeChange: (value: string) => void;
  fieldErrors: Record<string, string>;
};

export function PosDeliveryCard({
  recipientName,
  onRecipientNameChange,
  recipientPhone,
  onRecipientPhoneChange,
  recipientAddress,
  onRecipientAddressChange,
  expectedDeliveryDate,
  onExpectedDeliveryDateChange,
  expectedDeliveryTime,
  onExpectedDeliveryTimeChange,
  fieldErrors,
}: PosDeliveryCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Thông tin giao hàng</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-2">
          <Label htmlFor="recipient-name">Người nhận</Label>
          <Input
            id="recipient-name"
            value={recipientName}
            onChange={(event) => onRecipientNameChange(event.target.value)}
            placeholder="Nhập tên người nhận"
          />
          {fieldErrors.recipientName ? (
            <p className="text-xs text-destructive">{fieldErrors.recipientName}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="recipient-phone">Số điện thoại</Label>
          <Input
            id="recipient-phone"
            value={recipientPhone}
            onChange={(event) => onRecipientPhoneChange(event.target.value)}
            placeholder="Nhập số điện thoại"
          />
          {fieldErrors.recipientPhone ? (
            <p className="text-xs text-destructive">{fieldErrors.recipientPhone}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="recipient-address">Địa chỉ</Label>
          <Input
            id="recipient-address"
            value={recipientAddress}
            onChange={(event) => onRecipientAddressChange(event.target.value)}
            placeholder="Nhập địa chỉ giao hàng"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="delivery-date">Ngày nhận dự kiến</Label>
            <Input
              id="delivery-date"
              type="date"
              value={expectedDeliveryDate}
              onChange={(event) => onExpectedDeliveryDateChange(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="delivery-time">Giờ</Label>
            <Input
              id="delivery-time"
              type="time"
              value={expectedDeliveryTime}
              onChange={(event) => onExpectedDeliveryTimeChange(event.target.value)}
            />
          </div>
        </div>
        {fieldErrors.expectedDeliveryDate ? (
          <p className="text-xs text-destructive">{fieldErrors.expectedDeliveryDate}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

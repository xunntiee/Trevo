import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { OrderRecord } from "@/lib/api-client";

type OrderStatusDialogProps = {
  editingOrder: OrderRecord | null;
  status: OrderRecord["status"];
  paymentStatus: OrderRecord["paymentStatus"];
  shippingStatus: OrderRecord["shippingStatus"];
  notes: string;
  canUpdateOrders: boolean;
  isPending: boolean;
  onClose: () => void;
  onStatusChange: (value: OrderRecord["status"]) => void;
  onPaymentStatusChange: (value: OrderRecord["paymentStatus"]) => void;
  onShippingStatusChange: (value: OrderRecord["shippingStatus"]) => void;
  onNotesChange: (value: string) => void;
  onSave: () => void;
};

export function OrderStatusDialog({
  editingOrder,
  status,
  paymentStatus,
  shippingStatus,
  notes,
  canUpdateOrders,
  isPending,
  onClose,
  onStatusChange,
  onPaymentStatusChange,
  onShippingStatusChange,
  onNotesChange,
  onSave,
}: OrderStatusDialogProps) {
  return (
    <Dialog open={Boolean(editingOrder)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Cập nhật trạng thái đơn hàng</DialogTitle>
          <DialogDescription>
            {editingOrder?.orderNumber ?? "Đơn hàng"} - đồng bộ trạng thái đơn hàng, thanh toán và
            vận chuyển trước khi chuyển giao.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label>Trạng thái đơn hàng</Label>
              <Select value={status} onValueChange={(value) => onStatusChange(value as OrderRecord["status"])}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Nháp</SelectItem>
                  <SelectItem value="pending">Chờ xử lý</SelectItem>
                  <SelectItem value="confirmed">Đã xác nhận</SelectItem>
                  <SelectItem value="completed">Hoàn thành</SelectItem>
                  <SelectItem value="cancelled">Đã huỷ</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Thanh toán</Label>
              <Select
                value={paymentStatus}
                onValueChange={(value) => onPaymentStatusChange(value as OrderRecord["paymentStatus"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Chờ xử lý</SelectItem>
                  <SelectItem value="paid">Đã thanh toán</SelectItem>
                  <SelectItem value="failed">Thất bại</SelectItem>
                  <SelectItem value="refunded">Đã hoàn tiền</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Vận chuyển</Label>
              <Select
                value={shippingStatus}
                onValueChange={(value) => onShippingStatusChange(value as OrderRecord["shippingStatus"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Chờ xử lý</SelectItem>
                  <SelectItem value="shipping">Đang giao</SelectItem>
                  <SelectItem value="completed">Hoàn thành</SelectItem>
                  <SelectItem value="cancelled">Đã huỷ</SelectItem>
                  <SelectItem value="returned">Đã trả hàng</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="order-notes">Ghi chú nội bộ</Label>
            <Textarea
              id="order-notes"
              value={notes}
              onChange={(event) => onNotesChange(event.target.value)}
              placeholder="Ghi chú ngắn cho lần cập nhật trạng thái"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Huỷ
          </Button>
          <Button onClick={onSave} disabled={isPending || !canUpdateOrders}>
            {isPending ? "Đang lưu..." : "Lưu cập nhật"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

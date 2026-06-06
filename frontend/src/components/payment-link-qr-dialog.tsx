import { Copy, ExternalLink, Printer, ReceiptText } from "lucide-react";
import { showError, showSuccess } from "@/lib/toast-helpers";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/order-ui";

type PaymentLinkQrDialogProps = {
  open: boolean;
  orderId: string | null;
  orderNumber: string | null;
  total: number;
  paymentUrl: string | null;
  paymentQrUrl: string | null;
  transferContent: string | null;
  bankCode: string | null;
  bankAccount: string | null;
  accountName: string | null;
  paymentStatus: "pending" | "paid" | "failed" | "refunded" | null;
  isPolling: boolean;
  onClose: () => void;
};

export function PaymentLinkQrDialog(props: PaymentLinkQrDialogProps) {
  const {
    open,
    paymentUrl,
    paymentQrUrl,
    transferContent,
    bankCode,
    bankAccount,
    accountName,
    paymentStatus,
    orderId,
    orderNumber,
    total,
    isPolling,
    onClose,
  } = props;

  const handleCopy = async () => {
    if (!transferContent) {
      return;
    }

    try {
      await navigator.clipboard.writeText(transferContent);
      showSuccess("Đã sao chép nội dung chuyển khoản.");
    } catch {
      showError("Không sao chép được nội dung chuyển khoản.");
    }
  };

  const handleOpenPayment = () => {
    if (!paymentUrl) {
      return;
    }

    window.open(paymentUrl, "_blank", "noopener,noreferrer");
  };

  const handleOpenInvoice = () => {
    if (!orderId) {
      return;
    }

    window.open(`/orders/${orderId}/print`, "_blank", "noopener,noreferrer");
  };

  const handleOpenOrder = () => {
    if (!orderId) {
      return;
    }

    window.location.assign(`/orders/${orderId}`);
  };

  const isPaid = paymentStatus === "paid";
  const isFailed = paymentStatus === "failed";

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => (!nextOpen ? onClose() : undefined)}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Thanh toán SePay cho đơn POS</DialogTitle>
          <DialogDescription>
            Quét QR chuyển khoản bằng điện thoại của khách. Trevo sẽ tự cập nhật đơn khi SePay webhook báo giao dịch thành công.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 md:grid-cols-[320px_1fr]">
          <div className="rounded-2xl border border-border bg-muted/20 p-4">
            {paymentQrUrl ? (
              <img
                src={paymentQrUrl}
                alt="Mã QR thanh toán SePay"
                className="mx-auto size-[288px] rounded-xl bg-white p-3"
              />
            ) : (
              <Skeleton className="mx-auto size-[288px] rounded-xl" />
            )}
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Đơn hàng</p>
              <p className="mt-2 text-xl font-semibold">{orderNumber ?? "--"}</p>
              <p className="mt-1 text-sm text-muted-foreground">Tổng thanh toán {formatCurrency(total)}</p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 text-sm">
              <p className="font-medium">Trạng thái thanh toán</p>
              <p className="mt-2 text-sm text-muted-foreground">
                {isPaid
                  ? "Đã thanh toán thành công. Có thể in hóa đơn ngay."
                  : isFailed
                    ? "Thanh toán thất bại. Có thể đóng và tạo lại QR mới."
                    : isPolling
                      ? "Đang chờ webhook từ SePay. POS sẽ tự cập nhật khi khách thanh toán xong."
                      : "Đang chờ khách quét QR và chuyển khoản."}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 text-sm">
              <p className="font-medium">Thông tin chuyển khoản</p>
              <div className="mt-2 space-y-1 text-muted-foreground">
                <p>Ngân hàng: {bankCode ?? "--"}</p>
                <p>Số tài khoản: {bankAccount ?? "--"}</p>
                {accountName ? <p>Chủ tài khoản: {accountName}</p> : null}
                <p>
                  Nội dung:{" "}
                  <span className="font-medium text-foreground">{transferContent ?? "--"}</span>
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Button type="button" className="w-full" onClick={handleOpenPayment} disabled={!paymentUrl}>
                <ExternalLink className="mr-2 size-4" />
                Mở ảnh QR
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={handleCopy}
                disabled={!transferContent}
              >
                <Copy className="mr-2 size-4" />
                Sao chép nội dung chuyển khoản
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={handleOpenOrder} disabled={!orderId}>
              <ReceiptText className="mr-2 size-4" />
              Xem đơn hàng
            </Button>
            <Button type="button" variant="outline" onClick={handleOpenInvoice} disabled={!isPaid || !orderId}>
              <Printer className="mr-2 size-4" />
              In hóa đơn
            </Button>
          </div>
          <Button type="button" variant={isPaid ? "default" : "secondary"} onClick={onClose}>
            {isPaid ? "Đóng" : "Tạm đóng"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

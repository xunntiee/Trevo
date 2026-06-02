import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Copy, ExternalLink, Printer, ReceiptText } from "lucide-react";
import { toast } from "sonner";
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
  paymentStatus: "pending" | "paid" | "failed" | "refunded" | null;
  isPolling: boolean;
  onClose: () => void;
};

export function PaymentLinkQrDialog(props: PaymentLinkQrDialogProps) {
  const { open, paymentUrl, paymentStatus, orderId, orderNumber, total, isPolling, onClose } = props;
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    if (!open || !paymentUrl) {
      setQrDataUrl(null);
      return;
    }

    QRCode.toDataURL(paymentUrl, {
      width: 320,
      margin: 1,
      errorCorrectionLevel: "M",
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setQrDataUrl(dataUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, paymentUrl]);

  const handleCopy = async () => {
    if (!paymentUrl) {
      return;
    }

    try {
      await navigator.clipboard.writeText(paymentUrl);
      toast.success("Da copy lien ket thanh toan.");
    } catch {
      toast.error("Khong copy duoc lien ket thanh toan.");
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
          <DialogTitle>Thanh toan VNPAY cho don POS</DialogTitle>
          <DialogDescription>
            Quet QR bang dien thoai cua khach hoac mo lien ket thanh toan neu thiet bi quet khong mo duoc QR.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 md:grid-cols-[320px_1fr]">
          <div className="rounded-2xl border border-border bg-muted/20 p-4">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="Ma QR lien ket thanh toan VNPAY"
                className="mx-auto size-[288px] rounded-xl bg-white p-3"
              />
            ) : (
              <Skeleton className="mx-auto size-[288px] rounded-xl" />
            )}
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Don hang</p>
              <p className="mt-2 text-xl font-semibold">{orderNumber ?? "--"}</p>
              <p className="mt-1 text-sm text-muted-foreground">Tong thanh toan {formatCurrency(total)}</p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 text-sm">
              <p className="font-medium">Trang thai thanh toan</p>
              <p className="mt-2 text-sm text-muted-foreground">
                {isPaid
                  ? "Da thanh toan thanh cong. Co the in hoa don ngay."
                  : isFailed
                    ? "Thanh toan that bai. Co the dong modal va tao lai QR moi."
                    : isPolling
                      ? "Dang cho callback tu VNPAY. POS se tu cap nhat khi khach thanh toan xong."
                      : "Dang cho khach quet QR va thanh toan."}
              </p>
            </div>

            <div className="space-y-2">
              <Button type="button" className="w-full" onClick={handleOpenPayment} disabled={!paymentUrl}>
                <ExternalLink className="mr-2 size-4" />
                Mo trang thanh toan
              </Button>
              <Button type="button" variant="outline" className="w-full" onClick={handleCopy} disabled={!paymentUrl}>
                <Copy className="mr-2 size-4" />
                Copy lien ket thanh toan
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={handleOpenOrder} disabled={!orderId}>
              <ReceiptText className="mr-2 size-4" />
              Xem don hang
            </Button>
            <Button type="button" variant="outline" onClick={handleOpenInvoice} disabled={!isPaid || !orderId}>
              <Printer className="mr-2 size-4" />
              In hoa don
            </Button>
          </div>
          <Button type="button" variant={isPaid ? "default" : "secondary"} onClick={onClose}>
            {isPaid ? "Dong" : "Tam dong"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

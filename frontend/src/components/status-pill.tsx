import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileEdit,
  PackageCheck,
  RotateCcw,
  Truck,
  Wallet,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { statusBadgeClass } from "@/lib/order-ui";

const STATUS_LABELS: Record<string, string> = {
  // Order status
  draft: "Nháp",
  pending: "Chờ xử lý",
  confirmed: "Đã xác nhận",
  completed: "Hoàn thành",
  cancelled: "Đã hủy",
  // Payment / debt status
  unpaid: "Chưa thanh toán",
  partial: "Thanh toán một phần",
  overdue: "Quá hạn",
  paid: "Đã thanh toán",
  failed: "Thất bại",
  refunded: "Đã hoàn tiền",
  // Shipping status
  shipping: "Đang giao",
  returned: "Đã trả hàng",
};

// Icon kèm với màu để chống colorblind + screenshot đen trắng.
// WCAG 1.4.1 Use of Color - không dùng màu một mình làm signal.
const STATUS_ICONS: Record<string, LucideIcon> = {
  draft: FileEdit,
  pending: Clock,
  confirmed: CheckCircle2,
  completed: PackageCheck,
  cancelled: XCircle,
  unpaid: Clock,
  partial: Wallet,
  overdue: AlertTriangle,
  paid: Wallet,
  failed: XCircle,
  refunded: RotateCcw,
  shipping: Truck,
  returned: RotateCcw,
};

type StatusPillProps = {
  value: string;
  label?: string;
};

export function StatusPill({ value, label }: StatusPillProps) {
  const Icon = STATUS_ICONS[value];
  return (
    <Badge
      variant="outline"
      className={`inline-flex items-center gap-1 ${statusBadgeClass(value)}`}
    >
      {Icon ? <Icon className="size-3" aria-hidden="true" /> : null}
      <span>{label ?? STATUS_LABELS[value] ?? value}</span>
    </Badge>
  );
}

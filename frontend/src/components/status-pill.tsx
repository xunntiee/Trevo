import { Badge } from "@/components/ui/badge";
import { statusBadgeClass } from "@/lib/order-ui";

const STATUS_LABELS: Record<string, string> = {
  // Order status
  draft: "Nháp",
  pending: "Chờ xử lý",
  confirmed: "Đã xác nhận",
  completed: "Hoàn thành",
  cancelled: "Đã hủy",
  // Payment status
  paid: "Đã thanh toán",
  failed: "Thất bại",
  refunded: "Đã hoàn tiền",
  // Shipping status
  shipping: "Đang giao",
  returned: "Đã trả hàng",
};

type StatusPillProps = {
  value: string;
  label?: string;
};

export function StatusPill({ value, label }: StatusPillProps) {
  return (
    <Badge variant="outline" className={statusBadgeClass(value)}>
      {label ?? STATUS_LABELS[value] ?? value}
    </Badge>
  );
}

import { Badge } from "@/components/ui/badge";
import { statusBadgeClass } from "@/lib/order-ui";

type StatusPillProps = {
  value: string;
  label?: string;
};

export function StatusPill({ value, label }: StatusPillProps) {
  return (
    <Badge variant="outline" className={statusBadgeClass(value)}>
      {label ?? value}
    </Badge>
  );
}

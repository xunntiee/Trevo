import { formatCurrency } from "@/lib/order-ui";

type MoneyCellProps = {
  value: number;
  /**
   * className extra để override (vd `text-right`, `font-semibold`).
   */
  className?: string;
};

/**
 * Render giá tiền VND trong table cell với:
 *   - tabular-nums: cột số thẳng hàng
 *   - max-width + truncate: ngăn overflow cell với số lớn > 999tr
 *   - title attr: hover tooltip hiện full value
 *
 * Dùng thay <TableCell>{formatCurrency(x)}</TableCell> ở mọi list/table.
 */
export function MoneyCell({ value, className }: MoneyCellProps) {
  const formatted = formatCurrency(value);
  return (
    <span
      className={`inline-block max-w-[180px] truncate align-middle tabular-nums ${className ?? ""}`}
      title={formatted}
    >
      {formatted}
    </span>
  );
}

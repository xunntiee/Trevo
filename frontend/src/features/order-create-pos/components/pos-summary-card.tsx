import type { Promotion } from "@/lib/api-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/order-ui";

function SummaryRow({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className={strong ? "font-semibold" : "text-muted-foreground"}>{label}</span>
      <span className={strong ? "text-lg font-semibold" : "font-medium"}>{value}</span>
    </div>
  );
}

type PosSummaryCardProps = {
  subtotal: number;
  effectiveManualDiscount: number;
  selectedPromotion: Promotion | null;
  effectivePromotionDiscount: number;
  taxTotal: number;
  shippingFee: number;
  total: number;
};

export function PosSummaryCard({
  subtotal,
  effectiveManualDiscount,
  selectedPromotion,
  effectivePromotionDiscount,
  taxTotal,
  shippingFee,
  total,
}: PosSummaryCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Tong ket</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <SummaryRow label="Tam tinh" value={formatCurrency(subtotal)} />
        <SummaryRow
          label="Giam gia thu cong"
          value={`- ${formatCurrency(effectiveManualDiscount)}`}
        />
        <SummaryRow
          label={selectedPromotion ? `Ma ${selectedPromotion.code}` : "Khuyen mai"}
          value={`- ${formatCurrency(effectivePromotionDiscount)}`}
        />
        <SummaryRow label="VAT (10%)" value={formatCurrency(taxTotal)} />
        <SummaryRow label="Phi giao hang" value={formatCurrency(shippingFee)} />
        <div className="my-2 border-t" />
        <SummaryRow label="Tong cong" value={formatCurrency(total)} strong />
      </CardContent>
    </Card>
  );
}

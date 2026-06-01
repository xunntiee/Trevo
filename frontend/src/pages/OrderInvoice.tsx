import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { authClient } from "@/lib/auth-client";
import { useApiContext } from "@/hooks/use-api-context";
import { getApiErrorMessage, getOrderDetail } from "@/lib/api-client";
import { formatCurrency, formatDateTime, getCustomerLabel, parseDeliveryInfo } from "@/lib/order-ui";
import { parseOrganizationMetadata } from "@/lib/system-metadata";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

type WorkspaceOrg = {
  id: string;
  name: string;
  slug?: string | null;
  logo?: string | null;
  metadata?: unknown;
};

function InvoiceSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-8">
      <Skeleton className="h-12 w-60" />
      <Skeleton className="h-[720px] w-full rounded-lg" />
    </div>
  );
}

const statusLabels: Record<string, { label: string; cls: string }> = {
  draft: { label: "Nháp", cls: "bg-gray-100 text-gray-700 border-gray-300" },
  pending: { label: "Chờ xử lý", cls: "bg-amber-100 text-amber-800 border-amber-300" },
  confirmed: { label: "Đã xác nhận", cls: "bg-blue-100 text-blue-800 border-blue-300" },
  completed: { label: "Hoàn thành", cls: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  cancelled: { label: "Đã hủy", cls: "bg-rose-100 text-rose-800 border-rose-300" },
};

const paymentLabels: Record<string, { label: string; cls: string }> = {
  pending: { label: "Chưa thanh toán", cls: "bg-amber-100 text-amber-800 border-amber-300" },
  paid: { label: "Đã thanh toán", cls: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  failed: { label: "Thanh toán lỗi", cls: "bg-rose-100 text-rose-800 border-rose-300" },
  refunded: { label: "Đã hoàn tiền", cls: "bg-blue-100 text-blue-800 border-blue-300" },
};

function paymentMethodLabel(method?: string | null) {
  if (!method) return "—";
  switch (method) {
    case "cash":
      return "Tiền mặt";
    case "bank_transfer":
      return "Chuyển khoản";
    case "gateway":
      return "Cổng thanh toán";
    case "cod":
      return "Thanh toán khi nhận hàng (COD)";
    case "public":
      return "Đặt hàng công khai";
    default:
      return method;
  }
}

export default function OrderInvoicePage() {
  const { orderId } = useParams();
  const { context, isPending } = useApiContext();
  const { data: activeOrg } = authClient.useActiveOrganization();
  const workspaceOrg = activeOrg as WorkspaceOrg | undefined;
  const orgMeta = parseOrganizationMetadata(workspaceOrg?.metadata);

  const detailQuery = useQuery({
    queryKey: ["order-invoice", context?.organizationId, orderId],
    queryFn: async () => {
      if (!context || !orderId) {
        throw new Error("Thiếu ngữ cảnh đơn hàng");
      }
      return getOrderDetail(context, orderId);
    },
    enabled: Boolean(context && orderId),
  });

  if (isPending || detailQuery.isLoading) {
    return <InvoiceSkeleton />;
  }

  if (!context || detailQuery.isError || !detailQuery.data) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <p className="text-sm text-destructive">
          {detailQuery.isError
            ? getApiErrorMessage(detailQuery.error)
            : "Thiếu thông tin hoặc dữ liệu hóa đơn."}
        </p>
      </div>
    );
  }

  const order = detailQuery.data;
  const deliveryInfo = parseDeliveryInfo(order.deliveryInfo);
  const orderStatus = statusLabels[order.status] ?? statusLabels.pending;
  const paymentStatus = paymentLabels[order.paymentStatus] ?? paymentLabels.pending;
  const showBankInfo =
    order.paymentStatus === "pending" &&
    (order.paymentMethod === "bank_transfer" || order.paymentMethod === "gateway") &&
    orgMeta.payment.bankName &&
    orgMeta.payment.accountNumber;
  const orgName = workspaceOrg?.name ?? "Trevo Workspace";
  const orgLegalName = orgMeta.legalName || orgName;
  const orgLogo = workspaceOrg?.logo;
  const invoiceNumber = `${orgMeta.invoicePrefix || "INV"}-${order.orderNumber}`;
  const printDate = new Date();

  return (
    <>
      <style>{`
        @media print {
          @page { size: A4; margin: 12mm; }
          body { background: white !important; }
          .no-print { display: none !important; }
          .invoice-page { box-shadow: none !important; border: none !important; padding: 0 !important; }
          .invoice-section { break-inside: avoid; }
        }
        .invoice-page {
          font-family: 'Space Grotesk', 'Inter', sans-serif;
        }
      `}</style>

      <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-8">
        {/* Action bar - hidden on print */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2">
          <Button asChild variant="outline">
            <Link to={`/orders/${order.id}`}>
              <ArrowLeft className="mr-2 size-4" />
              Quay lại đơn hàng
            </Link>
          </Button>
          <Button onClick={() => window.print()}>
            <Printer className="mr-2 size-4" />
            In hóa đơn
          </Button>
        </div>

        {/* Invoice container */}
        <div className="invoice-page rounded-lg border border-border bg-white p-8 shadow-sm md:p-12">
          {/* ===== HEADER ===== */}
          <header className="invoice-section flex flex-wrap items-start justify-between gap-6 border-b-2 border-slate-800 pb-6">
            <div className="flex items-start gap-4">
              {orgLogo ? (
                <img
                  src={orgLogo}
                  alt={orgName}
                  className="size-16 rounded-lg object-cover ring-1 ring-slate-200"
                />
              ) : (
                <div className="flex size-16 items-center justify-center rounded-lg bg-slate-900 text-2xl font-bold text-white">
                  {orgName.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-slate-900">{orgLegalName}</h2>
                {orgMeta.taxId ? (
                  <p className="text-xs text-slate-600">Mã số thuế: {orgMeta.taxId}</p>
                ) : null}
                {orgMeta.address ? (
                  <p className="text-xs text-slate-600">{orgMeta.address}</p>
                ) : null}
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
                  {orgMeta.phone ? <span>ĐT: {orgMeta.phone}</span> : null}
                  {orgMeta.email ? <span>Email: {orgMeta.email}</span> : null}
                  {orgMeta.website ? <span>Web: {orgMeta.website}</span> : null}
                </div>
              </div>
            </div>

            <div className="text-right">
              <p className="text-xs uppercase tracking-widest text-slate-500">Hóa đơn bán hàng</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{invoiceNumber}</h1>
              <p className="mt-1 text-xs text-slate-500">
                Ngày phát hành: {formatDateTime(order.createdAt)}
              </p>
              <p className="text-xs text-slate-500">
                In ngày: {printDate.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
              </p>
            </div>
          </header>

          {/* ===== STATUS BADGES ===== */}
          <div className="invoice-section my-6 flex flex-wrap items-center gap-2 text-xs">
            <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium ${orderStatus.cls}`}>
              Trạng thái đơn: {orderStatus.label}
            </span>
            <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium ${paymentStatus.cls}`}>
              Thanh toán: {paymentStatus.label}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2 py-1 font-medium text-slate-700">
              Phương thức: {paymentMethodLabel(order.paymentMethod)}
            </span>
          </div>

          {/* ===== CUSTOMER & DELIVERY ===== */}
          <div className="invoice-section grid gap-6 border-t border-slate-200 pt-6 md:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-500">
                Khách hàng
              </p>
              <div className="space-y-1 text-sm">
                <p className="text-base font-semibold text-slate-900">
                  {order.customer?.name || getCustomerLabel(order)}
                </p>
                <p className="text-slate-700">
                  ĐT: {order.customer?.phone || deliveryInfo?.recipientPhone || "—"}
                </p>
                {order.customer?.email ? (
                  <p className="text-slate-700">Email: {order.customer.email}</p>
                ) : null}
                <p className="text-slate-700">
                  Địa chỉ: {order.customer?.address || deliveryInfo?.recipientAddress || "—"}
                </p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-500">
                Người nhận hàng
              </p>
              <div className="space-y-1 text-sm">
                <p className="text-base font-semibold text-slate-900">
                  {deliveryInfo?.recipientName || "Chưa xác định"}
                </p>
                <p className="text-slate-700">
                  ĐT: {deliveryInfo?.recipientPhone || "—"}
                </p>
                <p className="text-slate-700">
                  Địa chỉ: {deliveryInfo?.recipientAddress || "—"}
                </p>
                {deliveryInfo?.expectedDeliveryAt ? (
                  <p className="text-slate-700">
                    Giao dự kiến: {formatDateTime(deliveryInfo.expectedDeliveryAt)}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          {/* ===== ITEMS TABLE ===== */}
          <div className="invoice-section mt-6 overflow-hidden rounded-md border border-slate-300">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b-2 border-slate-300 bg-slate-100">
                  <th className="w-12 px-3 py-2 text-center font-semibold text-slate-700">STT</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">Sản phẩm / Mô tả</th>
                  <th className="w-16 px-3 py-2 text-center font-semibold text-slate-700">ĐVT</th>
                  <th className="w-16 px-3 py-2 text-right font-semibold text-slate-700">SL</th>
                  <th className="w-32 px-3 py-2 text-right font-semibold text-slate-700">Đơn giá</th>
                  <th className="w-36 px-3 py-2 text-right font-semibold text-slate-700">Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item, idx) => (
                  <tr key={item.id} className="border-b border-slate-200 last:border-0">
                    <td className="px-3 py-2 text-center text-slate-600">{idx + 1}</td>
                    <td className="px-3 py-2">
                      <p className="font-medium text-slate-900">{item.productName}</p>
                      {item.productSku ? (
                        <p className="text-xs text-slate-500">SKU: {item.productSku}</p>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-center text-slate-700">{item.productUnit || "—"}</td>
                    <td className="px-3 py-2 text-right text-slate-700">{item.quantity}</td>
                    <td className="px-3 py-2 text-right text-slate-700">
                      {formatCurrency(item.unitPrice)}
                    </td>
                    <td className="px-3 py-2 text-right font-medium text-slate-900">
                      {formatCurrency(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ===== TOTALS & NOTES ===== */}
          <div className="invoice-section mt-6 grid gap-6 md:grid-cols-[1fr_280px]">
            <div className="space-y-4">
              {order.notes ? (
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-slate-500">
                    Ghi chú
                  </p>
                  <p className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                    {order.notes}
                  </p>
                </div>
              ) : null}

              {showBankInfo ? (
                <div className="rounded-md border-2 border-dashed border-amber-400 bg-amber-50 p-4">
                  <p className="mb-2 text-xs font-bold uppercase tracking-widest text-amber-900">
                    Thông tin chuyển khoản
                  </p>
                  <div className="space-y-1 text-sm text-amber-950">
                    <p><strong>Ngân hàng:</strong> {orgMeta.payment.bankName}</p>
                    <p><strong>Số tài khoản:</strong> {orgMeta.payment.accountNumber}</p>
                    <p><strong>Chủ tài khoản:</strong> {orgMeta.payment.accountHolder || orgLegalName}</p>
                    <p><strong>Nội dung:</strong> {invoiceNumber}</p>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="space-y-2 rounded-md border border-slate-300 bg-slate-50 p-4 text-sm">
              <TotalRow label="Tạm tính" value={formatCurrency(order.subtotal)} />
              {order.promotionCode ? (
                <TotalRow
                  label="Khuyến mãi"
                  value={
                    order.promotionName
                      ? `${order.promotionName} (${order.promotionCode})`
                      : order.promotionCode
                  }
                />
              ) : null}
              {order.discountAmount > 0 ? (
                <TotalRow label="Giảm giá" value={`- ${formatCurrency(order.discountAmount)}`} />
              ) : null}
              {order.shippingFee > 0 ? (
                <TotalRow label="Phí giao hàng" value={formatCurrency(order.shippingFee)} />
              ) : null}
              <div className="my-2 border-t border-slate-300" />
              <div className="flex items-center justify-between text-base font-bold text-slate-900">
                <span>TỔNG CỘNG</span>
                <span>{formatCurrency(order.total)}</span>
              </div>
              <p className="pt-1 text-xs italic text-slate-600">(Đã bao gồm VAT nếu có)</p>
            </div>
          </div>

          {/* ===== SIGNATURE BLOCKS ===== */}
          <div className="invoice-section mt-10 grid gap-8 border-t border-slate-200 pt-8 md:grid-cols-2">
            <div className="text-center">
              <p className="text-sm font-semibold text-slate-700">Khách hàng</p>
              <p className="text-xs italic text-slate-500">(Ký, ghi rõ họ tên)</p>
              <div className="mt-12 border-t border-slate-300 pt-1 text-xs text-slate-500">
                Ngày ___/___/______
              </div>
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold text-slate-700">Người bán hàng</p>
              <p className="text-xs italic text-slate-500">(Ký, ghi rõ họ tên)</p>
              <div className="mt-12 border-t border-slate-300 pt-1 text-xs text-slate-500">
                Ngày ___/___/______
              </div>
            </div>
          </div>

          {/* ===== FOOTER ===== */}
          <footer className="mt-8 border-t border-slate-200 pt-4 text-center text-xs text-slate-500">
            <p className="font-medium">Cảm ơn quý khách đã mua hàng tại {orgName}!</p>
            <p className="mt-1">Hóa đơn được phát hành từ hệ thống Trevo</p>
          </footer>
        </div>
      </div>
    </>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-slate-700">
      <span>{label}</span>
      <span className="font-medium text-slate-900">{value}</span>
    </div>
  );
}

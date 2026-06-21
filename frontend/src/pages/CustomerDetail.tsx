import { useState, type FormEvent } from "react";
import { ArrowLeft } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
import { useApiContext } from "@/hooks/use-api-context";
import {
  getApiErrorMessage,
  getCustomerDetail,
  redeemCustomerLoyalty,
} from "@/lib/api-client";
import { formatCurrency, formatDateOnly, formatDateTime } from "@/lib/order-ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SafeDialogContent } from "@/components/safe-dialog-content";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
import { IntegerInput } from "@/components/integer-input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { loyaltyEnabled } from "@/lib/feature-flags";

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-sm font-medium">{value}</p>
    </div>
  );
}

function formatLoyaltyDelta(points: number) {
  return `${points > 0 ? "+" : ""}${points}`;
}

function getLoyaltyEntryLabel(entryType: string) {
  switch (entryType) {
    case "earn":
      return "Cộng điểm";
    case "revoke":
      return "Điều chỉnh giảm";
    case "redeem":
      return "Đổi điểm";
    case "expire":
      return "Hết hạn";
    default:
      return "Điều chỉnh";
  }
}

const loyaltyTierBenefits = [
  {
    tier: "Member",
    minimumPoints: 0,
    benefits: [
      "Bắt đầu tích 1 điểm mỗi 10.000 VND thanh toán thành công.",
      "Theo dõi lịch sử điểm ngay trong hồ sơ khách hàng.",
    ],
  },
  {
    tier: "Silver",
    minimumPoints: 100,
    benefits: [
      "Đánh dấu nhóm khách quay lại để ưu tiên CSKH.",
      "Đủ điểm để bắt đầu đổi loyalty cho ưu đãi nội bộ.",
    ],
  },
  {
    tier: "Gold",
    minimumPoints: 300,
    benefits: [
      "Phù hợp khách hàng mua thường xuyên và đơn giá trị cao.",
      "Nhân viên dễ nhận diện nhóm khách cần chăm sóc ưu tiên.",
    ],
  },
  {
    tier: "Platinum",
    minimumPoints: 700,
    benefits: [
      "Mốc loyalty cao nhất hiện tại của Trevo.",
      "Dành riêng cho khách hàng thân thiết có giá trị mua lặp lại lớn.",
    ],
  },
] as const;

function resolveTierBenefits(tier: string | null) {
  return (
    loyaltyTierBenefits.find((item) => item.tier === tier) ??
    loyaltyTierBenefits[0]
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-10 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
      </div>
      <Skeleton className="h-40 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  );
}

export default function CustomerDetailPage() {
  const { customerId } = useParams();
  const { context, isPending } = useApiContext();
  const queryClient = useQueryClient();
  const [isRedeemDialogOpen, setIsRedeemDialogOpen] = useState(false);
  const [redeemPoints, setRedeemPoints] = useState("");
  const [redeemNote, setRedeemNote] = useState("");

  const isRedeemFormDirty =
    isRedeemDialogOpen &&
    (redeemPoints.trim().length > 0 || redeemNote.trim().length > 0);
  useUnsavedChangesWarning(isRedeemFormDirty);

  const detailQuery = useQuery({
    queryKey: ["customer-detail", context?.organizationId, customerId],
    queryFn: async () => {
      if (!context || !customerId) {
        throw new Error("Missing context or customerId");
      }
      return getCustomerDetail(context, customerId);
    },
    enabled: Boolean(context && customerId),
  });

  const redeemMutation = useMutation({
    mutationFn: async () => {
      if (!context || !customerId) {
        throw new Error("Missing context or customerId");
      }

      return redeemCustomerLoyalty(context, customerId, {
        points: Number(redeemPoints),
        note: redeemNote.trim() || undefined,
      });
    },
    onSuccess: async (result) => {
      showSuccess(`Đã đổi ${Math.abs(result.loyaltyEntry.points)} điểm loyalty.`);
      setIsRedeemDialogOpen(false);
      setRedeemPoints("");
      setRedeemNote("");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["customer-detail", context?.organizationId, customerId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["customers", context?.organizationId],
        }),
      ]);
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  if (isPending || detailQuery.isLoading) {
    return <DetailSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Thiếu ngữ cảnh không gian làm việc"
        message="Vui lòng chọn tổ chức trước khi xem chi tiết khách hàng."
        className="mt-4"
      />
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <StatePanel
        tone="danger"
        title="Không tìm thấy khách hàng"
        message={
          detailQuery.isError
            ? getApiErrorMessage(detailQuery.error)
            : "Thông tin khách hàng không khả dụng."
        }
        className="mt-4"
      />
    );
  }

  const { customer, receivableSummary, loyaltyEntries, recentOrders, stats } = detailQuery.data;
  const availablePoints = Number(customer.loyaltyPoints ?? 0);
  const activeTier = resolveTierBenefits(customer.loyaltyTier);

  function handleRedeemSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const points = Number(redeemPoints);
    if (!Number.isFinite(points) || points <= 0) {
      showError("Số điểm đổi phải lớn hơn 0.");
      return;
    }

    if (points > availablePoints) {
      showError("Số điểm đổi vượt quá số điểm hiện có.");
      return;
    }

    redeemMutation.mutate();
  }

  return (
    <div className="space-y-4 py-4">
      <PageBreadcrumb
        items={[
          { label: "Khách hàng", to: "/customers" },
          { label: customer.name },
        ]}
      />
      <PageHeader
        eyebrow="Bán hàng"
        title={customer.name}
        description={
          loyaltyEnabled
            ? "Xem hồ sơ liên hệ, loyalty, và lịch sử đơn hàng gần đây của khách hàng."
            : "Xem hồ sơ liên hệ và lịch sử đơn hàng gần đây của khách hàng."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline">
              <Link to="/customers">
                <ArrowLeft className="mr-2 size-4" />
                Quay lại danh sách
              </Link>
            </Button>
            {loyaltyEnabled ? (
              <Button
                onClick={() => setIsRedeemDialogOpen(true)}
                disabled={availablePoints <= 0}
              >
                Đổi điểm
              </Button>
            ) : null}
          </div>
        }
      />

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Hồ sơ liên hệ</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <InfoItem label="Mã khách" value={customer.customerCode || "-"} />
          <InfoItem label="Loại khách" value={customer.customerType || "-"} />
          <InfoItem label="Trạng thái" value={customer.status || "-"} />
          <InfoItem label="Người liên hệ" value={customer.contactPerson || "-"} />
          <InfoItem label="Số điện thoại" value={customer.phone || "-"} />
          <InfoItem label="Email" value={customer.email || "-"} />
          <InfoItem label="Công ty" value={customer.companyName || "-"} />
          <InfoItem label="Mã số thuế" value={customer.taxCode || "-"} />
          <InfoItem label="Địa chỉ" value={customer.address || "-"} />
          <InfoItem label="Kênh nguồn" value={customer.sourceChannel || "-"} />
          <InfoItem
            label="PT thanh toán ưa thích"
            value={customer.preferredPaymentMethod || "-"}
          />
          {loyaltyEnabled ? (
            <InfoItem label="Hạng thành viên" value={customer.loyaltyTier || "-"} />
          ) : null}
          {loyaltyEnabled ? (
            <InfoItem label="Điểm tích lũy" value={String(customer.loyaltyPoints ?? 0)} />
          ) : null}
          <InfoItem
            label="Công nợ hiện tại"
            value={formatCurrency(customer.currentDebt ?? 0)}
          />
          <InfoItem
            label="Hạn mức công nợ"
            value={formatCurrency(customer.creditLimit ?? 0)}
          />
          <InfoItem label="Ghi chú" value={customer.notes || "-"} />
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Tổng hợp kinh doanh</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          <InfoItem label="Tổng số đơn" value={String(stats.orderCount)} />
          <InfoItem label="Giá trị trọn đời" value={formatCurrency(stats.lifetimeValue)} />
          <InfoItem
            label="Lần mua gần nhất"
            value={stats.lastOrderAt ? formatDateOnly(stats.lastOrderAt) : "-"}
          />
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Công nợ phải thu</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <InfoItem
            label="Đang phải thu"
            value={formatCurrency(receivableSummary.totalReceivable)}
          />
          <InfoItem
            label="Quá hạn"
            value={formatCurrency(receivableSummary.overdueReceivable)}
          />
          <InfoItem
            label="Khoản đang mở"
            value={String(receivableSummary.openReceivableCount)}
          />
          <InfoItem
            label="Kỳ đến hạn gần nhất"
            value={
              receivableSummary.nextDueDate
                ? formatDateOnly(receivableSummary.nextDueDate)
                : "-"
            }
          />
        </CardContent>
      </Card>

      {loyaltyEnabled ? (
        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader className="gap-2">
            <CardTitle className="text-base">Tier benefits</CardTitle>
            <p className="text-sm text-muted-foreground">
              Quy tắc loyalty hiện tại: 1 điểm cho mỗi 10.000 VND thanh toán thành
              công. Hạng hiện tại của khách: {activeTier.tier}.
            </p>
          </CardHeader>
          <CardContent className="grid gap-3 xl:grid-cols-4">
            {loyaltyTierBenefits.map((tier) => {
              const isActive = activeTier.tier === tier.tier;

              return (
                <div
                  key={tier.tier}
                  className={`rounded-xl border p-4 ${
                    isActive
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border/70"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">{tier.tier}</p>
                      <p className="text-xs text-muted-foreground">
                        Mốc từ {tier.minimumPoints} điểm
                      </p>
                    </div>
                    {isActive ? (
                      <span className="rounded-full bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground">
                        Đang áp dụng
                      </span>
                    ) : null}
                  </div>
                  <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                    {tier.benefits.map((benefit) => (
                      <li key={benefit}>{benefit}</li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      {loyaltyEnabled ? (
        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Lịch sử điểm loyalty</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Thời gian</TableHead>
                  <TableHead>Loại</TableHead>
                  <TableHead className="text-right">Biến động</TableHead>
                  <TableHead className="text-right">Số dư sau</TableHead>
                  <TableHead>Ghi chú</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loyaltyEntries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-20 text-center text-muted-foreground">
                      Khách hàng chưa có lịch sử loyalty.
                    </TableCell>
                  </TableRow>
                ) : (
                  loyaltyEntries.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>{formatDateTime(entry.createdAt)}</TableCell>
                      <TableCell>{getLoyaltyEntryLabel(entry.entryType)}</TableCell>
                      <TableCell
                        className={`text-right font-medium ${
                          entry.points >= 0 ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {formatLoyaltyDelta(entry.points)}
                      </TableCell>
                      <TableCell className="text-right">{entry.balanceAfter}</TableCell>
                      <TableCell>{entry.note || "-"}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Đơn hàng gần đây</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã đơn</TableHead>
                <TableHead>Ngày tạo</TableHead>
                <TableHead className="text-right">Tổng tiền</TableHead>
                <TableHead>Thanh toán</TableHead>
                <TableHead>Vận chuyển</TableHead>
                <TableHead>Trạng thái</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-20 text-center text-muted-foreground">
                    Khách hàng chưa có đơn hàng.
                  </TableCell>
                </TableRow>
              ) : (
                recentOrders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-medium">
                      <Link to={`/orders/${order.id}`} className="hover:underline">
                        {order.orderNumber}
                      </Link>
                    </TableCell>
                    <TableCell>{formatDateTime(order.createdAt)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(order.total)}</TableCell>
                    <TableCell>
                      <StatusPill value={order.paymentStatus} />
                    </TableCell>
                    <TableCell>
                      <StatusPill value={order.shippingStatus} />
                    </TableCell>
                    <TableCell>
                      <StatusPill value={order.status} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {loyaltyEnabled ? (
        <Dialog
          open={isRedeemDialogOpen}
          onOpenChange={(open) => {
            setIsRedeemDialogOpen(open);
            if (!open && !redeemMutation.isPending) {
              setRedeemPoints("");
              setRedeemNote("");
            }
          }}
        >
          <SafeDialogContent isDirty={isRedeemFormDirty} className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Đổi điểm loyalty</DialogTitle>
              <DialogDescription>
                Ghi nhận một lần đổi điểm thủ công cho khách hàng này. Hệ thống sẽ
                lưu vào loyalty ledger và cập nhật lại hạng thành viên.
              </DialogDescription>
            </DialogHeader>

            <form className="space-y-4" onSubmit={handleRedeemSubmit}>
              <div className="rounded-xl border border-border/70 bg-muted/30 p-4">
                <p className="text-sm text-muted-foreground">Số điểm khả dụng</p>
                <p className="mt-1 text-2xl font-semibold">{availablePoints}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Hạng hiện tại: {customer.loyaltyTier || "Member"}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="redeem-points">Số điểm đổi</Label>
                <IntegerInput
                  id="redeem-points"
                  min={1}
                  value={redeemPoints === "" ? "" : Number(redeemPoints)}
                  onChange={(v) => setRedeemPoints(v === undefined ? "" : String(v))}
                  placeholder="Nhập số điểm cần đổi"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="redeem-note">Ghi chú</Label>
                <Textarea
                  id="redeem-note"
                  value={redeemNote}
                  onChange={(event) => setRedeemNote(event.target.value)}
                  placeholder="Ví dụ: Đổi điểm cho ưu đãi sinh nhật"
                  rows={4}
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsRedeemDialogOpen(false)}
                  disabled={redeemMutation.isPending}
                >
                  Hủy
                </Button>
                <Button type="submit" disabled={redeemMutation.isPending || availablePoints <= 0}>
                  {redeemMutation.isPending ? "Đang xử lý..." : "Xác nhận đổi điểm"}
                </Button>
              </DialogFooter>
            </form>
          </SafeDialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}

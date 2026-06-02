import { useState, type FormEvent } from "react";
import { ArrowLeft } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
import { useApiContext } from "@/hooks/use-api-context";
import {
  getApiErrorMessage,
  getCustomerDetail,
  redeemCustomerLoyalty,
} from "@/lib/api-client";
import { formatCurrency, formatDateTime } from "@/lib/order-ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
      return "Cong diem";
    case "revoke":
      return "Dieu chinh giam";
    case "redeem":
      return "Doi diem";
    case "expire":
      return "Het han";
    default:
      return "Dieu chinh";
  }
}

const loyaltyTierBenefits = [
  {
    tier: "Member",
    minimumPoints: 0,
    benefits: [
      "Bat dau tich 1 diem moi 10.000 VND thanh toan thanh cong.",
      "Theo doi lich su diem ngay trong ho so khach hang.",
    ],
  },
  {
    tier: "Silver",
    minimumPoints: 100,
    benefits: [
      "Danh dau nhom khach quay lai de uu tien CSKH.",
      "Du diem de bat dau doi loyalty cho uu dai noi bo.",
    ],
  },
  {
    tier: "Gold",
    minimumPoints: 300,
    benefits: [
      "Phu hop khach hang mua thuong xuyen va don gia tri cao.",
      "Nhan vien de nhan dien nhom khach can cham soc uu tien.",
    ],
  },
  {
    tier: "Platinum",
    minimumPoints: 700,
    benefits: [
      "Moc loyalty cao nhat hien tai cua Trevo.",
      "Danh rieng cho khach hang than thiet co gia tri mua lap lai lon.",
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
      toast.success(`Da doi ${Math.abs(result.loyaltyEntry.points)} diem loyalty.`);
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
      toast.error(getApiErrorMessage(error));
    },
  });

  if (isPending || detailQuery.isLoading) {
    return <DetailSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Thieu ngu canh khong gian lam viec"
        message="Vui long chon to chuc truoc khi xem chi tiet khach hang."
        className="mt-4"
      />
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <StatePanel
        tone="danger"
        title="Khong tim thay khach hang"
        message={
          detailQuery.isError
            ? getApiErrorMessage(detailQuery.error)
            : "Thong tin khach hang khong kha dung."
        }
        className="mt-4"
      />
    );
  }

  const { customer, loyaltyEntries, recentOrders, stats } = detailQuery.data;
  const availablePoints = Number(customer.loyaltyPoints ?? 0);
  const activeTier = resolveTierBenefits(customer.loyaltyTier);

  function handleRedeemSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const points = Number(redeemPoints);
    if (!Number.isFinite(points) || points <= 0) {
      toast.error("So diem doi phai lon hon 0.");
      return;
    }

    if (points > availablePoints) {
      toast.error("So diem doi vuot qua so diem hien co.");
      return;
    }

    redeemMutation.mutate();
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Chi tiet khach hang"
        title={customer.name}
        description="Xem ho so lien he, loyalty, va lich su don hang gan day cua khach hang."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline">
              <Link to="/customers">
                <ArrowLeft className="mr-2 size-4" />
                Quay lai danh sach
              </Link>
            </Button>
            <Button
              onClick={() => setIsRedeemDialogOpen(true)}
              disabled={availablePoints <= 0}
            >
              Doi diem
            </Button>
          </div>
        }
      />

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Ho so lien he</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <InfoItem label="Ma khach" value={customer.customerCode || "-"} />
          <InfoItem label="Loai khach" value={customer.customerType || "-"} />
          <InfoItem label="Trang thai" value={customer.status || "-"} />
          <InfoItem label="Nguoi lien he" value={customer.contactPerson || "-"} />
          <InfoItem label="So dien thoai" value={customer.phone || "-"} />
          <InfoItem label="Email" value={customer.email || "-"} />
          <InfoItem label="Cong ty" value={customer.companyName || "-"} />
          <InfoItem label="Ma so thue" value={customer.taxCode || "-"} />
          <InfoItem label="Dia chi" value={customer.address || "-"} />
          <InfoItem label="Kenh nguon" value={customer.sourceChannel || "-"} />
          <InfoItem
            label="PT thanh toan ua thich"
            value={customer.preferredPaymentMethod || "-"}
          />
          <InfoItem label="Hang thanh vien" value={customer.loyaltyTier || "-"} />
          <InfoItem label="Diem tich luy" value={String(customer.loyaltyPoints ?? 0)} />
          <InfoItem
            label="Cong no hien tai"
            value={formatCurrency(customer.currentDebt ?? 0)}
          />
          <InfoItem
            label="Han muc cong no"
            value={formatCurrency(customer.creditLimit ?? 0)}
          />
          <InfoItem label="Ghi chu" value={customer.notes || "-"} />
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Tong hop kinh doanh</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          <InfoItem label="Tong so don" value={String(stats.orderCount)} />
          <InfoItem label="Gia tri tron doi" value={formatCurrency(stats.lifetimeValue)} />
          <InfoItem
            label="Lan mua gan nhat"
            value={stats.lastOrderAt ? formatDateTime(stats.lastOrderAt) : "-"}
          />
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader className="gap-2">
          <CardTitle className="text-base">Tier benefits</CardTitle>
          <p className="text-sm text-muted-foreground">
            Quy tac loyalty hien tai: 1 diem cho moi 10.000 VND thanh toan thanh
            cong. Hang hien tai cua khach: {activeTier.tier}.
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
                      Moc tu {tier.minimumPoints} diem
                    </p>
                  </div>
                  {isActive ? (
                    <span className="rounded-full bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground">
                      Dang ap dung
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

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Lich su diem loyalty</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Thoi gian</TableHead>
                <TableHead>Loai</TableHead>
                <TableHead className="text-right">Bien dong</TableHead>
                <TableHead className="text-right">So du sau</TableHead>
                <TableHead>Ghi chu</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loyaltyEntries.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-20 text-center text-muted-foreground">
                    Khach hang chua co lich su loyalty.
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

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Don hang gan day</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ma don</TableHead>
                <TableHead>Ngay tao</TableHead>
                <TableHead className="text-right">Tong tien</TableHead>
                <TableHead>Thanh toan</TableHead>
                <TableHead>Van chuyen</TableHead>
                <TableHead>Trang thai</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-20 text-center text-muted-foreground">
                    Khach hang chua co don hang.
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
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Doi diem loyalty</DialogTitle>
            <DialogDescription>
              Ghi nhan mot lan doi diem thu cong cho khach hang nay. He thong se
              luu vao loyalty ledger va cap nhat lai hang thanh vien.
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-4" onSubmit={handleRedeemSubmit}>
            <div className="rounded-xl border border-border/70 bg-muted/30 p-4">
              <p className="text-sm text-muted-foreground">So diem kha dung</p>
              <p className="mt-1 text-2xl font-semibold">{availablePoints}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                Hang hien tai: {customer.loyaltyTier || "Member"}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="redeem-points">So diem doi</Label>
              <Input
                id="redeem-points"
                type="number"
                min={1}
                step={1}
                value={redeemPoints}
                onChange={(event) => setRedeemPoints(event.target.value)}
                placeholder="Nhap so diem can doi"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="redeem-note">Ghi chu</Label>
              <Textarea
                id="redeem-note"
                value={redeemNote}
                onChange={(event) => setRedeemNote(event.target.value)}
                placeholder="Vi du: Doi diem cho uu dai sinh nhat"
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
                Huy
              </Button>
              <Button type="submit" disabled={redeemMutation.isPending || availablePoints <= 0}>
                {redeemMutation.isPending ? "Dang xu ly..." : "Xac nhan doi diem"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

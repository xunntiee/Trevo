import { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { AlertTriangle, Copy, HardDrive, Landmark, Webhook } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { PageHeader } from "@/components/page-header";
import { organizationPaymentFormSchema } from "@/lib/form-schemas";
import {
  mergeOrganizationMetadata,
  parseOrganizationMetadata,
  type OrganizationMetadata,
} from "@/lib/system-metadata";
import { ApiKeysManager } from "@/features/system/components/ApiKeysManager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type WorkspaceOrganization = {
  id: string;
  name: string;
  slug?: string | null;
  metadata?: unknown;
};

function getFieldErrors(error: { issues: Array<{ path: PropertyKey[]; message: string }> }) {
  const nextErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !nextErrors[key]) {
      nextErrors[key] = issue.message;
    }
  }
  return nextErrors;
}

export default function SystemSettingsPage() {
  const { data: activeOrg } = authClient.useActiveOrganization();
  const { data: orgs } = authClient.useListOrganizations();

  const organization = useMemo(
    () => ((activeOrg ?? orgs?.[0]) as WorkspaceOrganization | undefined),
    [activeOrg, orgs],
  );

  const [form, setForm] = useState({
    provider: "bank_transfer" as "vnpay" | "bank_transfer",
    bankName: "",
    accountNumber: "",
    accountHolder: "",
    webhookSecret: "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!organization) {
      return;
    }

    const metadata = parseOrganizationMetadata(organization.metadata);
    setForm({
      provider: metadata.payment.provider,
      bankName: metadata.payment.bankName,
      accountNumber: metadata.payment.accountNumber,
      accountHolder: metadata.payment.accountHolder,
      webhookSecret: metadata.payment.webhookSecret,
    });
  }, [organization]);

  const updateMutation = useMutation({
    mutationFn: async (patch: Partial<OrganizationMetadata>) => {
      if (!organization) {
        throw new Error("Missing organization context");
      }

      const { data, error } = await authClient.organization.update({
        organizationId: organization.id,
        data: {
          metadata: mergeOrganizationMetadata(organization.metadata, patch),
        },
      });

      if (error) {
        throw new Error(error.message || "Failed to update settings");
      }

      return data;
    },
    onSuccess: () => {
      toast.success("Đã cập nhật cài đặt hệ thống");
      setFieldErrors({});
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to update settings");
    },
  });

  const metadata = parseOrganizationMetadata(organization?.metadata);
  const publicApiBaseUrl = `${import.meta.env.VITE_API_BASE_URL ?? window.location.origin.replace(/\/$/, "")}/api/public`;
  const paymentReturnUrl = `${publicApiBaseUrl}/payments/vnpay-return`;
  const paymentIpnUrl = `${publicApiBaseUrl}/payments/vnpay-ipn`;
  const paymentWebhookUrl = `${paymentReturnUrl} | IPN: ${paymentIpnUrl}`;

  const onSavePayment = () => {
    if (form.provider === "bank_transfer") {
      const parsed = organizationPaymentFormSchema.safeParse({
        bankName: form.bankName,
        accountNumber: form.accountNumber,
        accountHolder: form.accountHolder,
      });
      if (!parsed.success) {
        setFieldErrors(getFieldErrors(parsed.error));
        return;
      }
    }

    setFieldErrors({});
    updateMutation.mutate({
      payment: {
        provider: form.provider,
        bankName: form.bankName.trim(),
        accountNumber: form.accountNumber.trim(),
        accountHolder: form.accountHolder.trim(),
        webhookSecret: form.webhookSecret.trim() || "manual-confirm",
      },
    });
  };

  const toggleDriveConnection = () => {
    updateMutation.mutate({
      integrations: {
        googleDriveConnected: !metadata.integrations.googleDriveConnected,
      },
    });
  };

  const copyPaymentUrl = async (value: string) => {
    await navigator.clipboard.writeText(value);
    toast.success("Đã sao chép URL");
  };
  const copyWebhookUrl = async () => {
    await copyPaymentUrl(paymentWebhookUrl);
  };

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Hệ thống"
        title="Tích hợp và cài đặt thanh toán"
        description="Quản lý truy cập bên ngoài, cấu hình VNPAY và thiết lập thanh toán công khai ngay trong không gian làm việc."
      />

      <ApiKeysManager
        title="Tích hợp API key bên ngoài"
        description="Cấp phát và thu hồi khóa truy cập cho trang đích, đối tác hoặc script đồng bộ dữ liệu bên ngoài."
      />

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base">Google Drive</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Lưu trạng thái tích hợp tại metadata của tổ chức để phục vụ demo hệ thống.
              </p>
            </div>
            <Badge variant={metadata.integrations.googleDriveConnected ? "default" : "secondary"}>
              {metadata.integrations.googleDriveConnected ? "Đã kết nối" : "Chưa kết nối"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3 text-sm text-muted-foreground">
            <HardDrive className="mt-0.5 size-5" />
            <p>
              Trạng thái tích hợp này phục vụ mục đích demo. Cho thấy cách Trevo hiển thị cài đặt hệ thống
              cấp tổ chức mà chưa cần thêm module tài liệu riêng.
            </p>
          </div>
          <Button variant="outline" onClick={toggleDriveConnection} disabled={updateMutation.isPending}>
            {metadata.integrations.googleDriveConnected ? "Ngắt kết nối" : "Kết nối Google Drive"}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-amber-200 bg-amber-50/30 shadow-sm shadow-black/[0.02] dark:border-amber-800/50 dark:bg-amber-950/10">
        <CardHeader className="space-y-3">
          <CardTitle className="text-base">Cấu hình thanh toán</CardTitle>
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-medium">Han che ky thuat</p>
              <p className="mt-0.5 text-xs">
                Trevo da ho tro `vnpay` theo luong redirect/return/IPN va `bank_transfer` cho
                xac nhan thu cong. De thanh toan live, can cau hinh them VNPAY_TMN_CODE va
                VNPAY_HASH_SECRET trong backend env.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="payment-provider">Phuong thuc thanh toan cong khai</Label>
            <Select
              value={form.provider}
              onValueChange={(value) =>
                setForm((current) => ({
                  ...current,
                  provider: value as "vnpay" | "bank_transfer",
                }))
              }
            >
              <SelectTrigger id="payment-provider">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="vnpay">VNPay sandbox</SelectItem>
                <SelectItem value="bank_transfer">Chuyen khoan ngan hang</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              `vnpay` se redirect khach sang cong thanh toan sandbox. `bank_transfer` tao huong
              dan chuyen khoan va cho phep xac nhan thu cong sau khi khach chuyen tien.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="payment-bank">Ngân hàng</Label>
              <Input
                id="payment-bank"
                value={form.bankName}
                onChange={(event) => setForm((current) => ({ ...current, bankName: event.target.value }))}
                placeholder="BIDV - Ngân hàng thụ hưởng"
              />
              {fieldErrors.bankName ? <p className="text-xs text-destructive">{fieldErrors.bankName}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="payment-holder">Chủ tài khoản</Label>
              <Input
                id="payment-holder"
                value={form.accountHolder}
                onChange={(event) => setForm((current) => ({ ...current, accountHolder: event.target.value }))}
                placeholder="TÊN CHỦ TÀI KHOẢN"
              />
              {fieldErrors.accountHolder ? <p className="text-xs text-destructive">{fieldErrors.accountHolder}</p> : null}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="payment-account-number">Số tài khoản</Label>
              <Input
                id="payment-account-number"
                value={form.accountNumber}
                onChange={(event) => setForm((current) => ({ ...current, accountNumber: event.target.value }))}
                placeholder="Số tài khoản nhận tiền"
              />
              {fieldErrors.accountNumber ? <p className="text-xs text-destructive">{fieldErrors.accountNumber}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="payment-webhook-secret">Ghi chú cấu hình</Label>
              <Input
                id="payment-webhook-secret"
                type="password"
                value={form.webhookSecret}
                onChange={(event) => setForm((current) => ({ ...current, webhookSecret: event.target.value }))}
                placeholder="Không bắt buộc. Trevo dùng env backend để ký số VNPAY."
              />
              <p className="text-xs text-muted-foreground">
                Trường này chỉ giữ tương thích metadata cũ. Secret thật của VNPAY không nhập ở đây.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-muted/15 p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Webhook className="size-4" />
              VNPAY return URL
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              URL này dùng cho browser redirect sau khi khách thanh toán xong trên VNPAY sandbox.
            </p>
            <div className="mt-3 flex gap-2">
              <Input value={paymentWebhookUrl} readOnly />
              <Button variant="outline" size="icon" onClick={copyWebhookUrl}>
                <Copy className="size-4" />
              </Button>
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={onSavePayment} disabled={updateMutation.isPending}>
              <Landmark className="mr-2 size-4" />
              {updateMutation.isPending ? "Đang lưu..." : "Lưu thay đổi"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  HardDrive,
  Save,
  Webhook,
} from "lucide-react";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { authClient } from "@/lib/auth-client";
import { runtimeApiBaseUrl } from "@/lib/runtime-base-url";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { PageHeader } from "@/components/page-header";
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

type WorkspaceOrganization = {
  id: string;
  name: string;
  slug?: string | null;
  metadata?: unknown;
};

export default function SystemSettingsPage() {
  const { data: activeOrg } = authClient.useActiveOrganization();
  const { data: orgs } = authClient.useListOrganizations();
  const [showWebhookSecret, setShowWebhookSecret] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    bankCode: "",
    bankAccount: "",
    accountName: "",
    qrTemplate: "compact",
    webhookSecret: "",
  });

  const organization = useMemo(
    () => ((activeOrg ?? orgs?.[0]) as WorkspaceOrganization | undefined),
    [activeOrg, orgs],
  );

  const metadata = useMemo(
    () => parseOrganizationMetadata(organization?.metadata),
    [organization?.metadata],
  );

  useEffect(() => {
    setPaymentForm({
      bankCode: metadata.payment.bankCode,
      bankAccount: metadata.payment.bankAccount,
      accountName: metadata.payment.accountName,
      qrTemplate: metadata.payment.qrTemplate,
      webhookSecret: metadata.payment.webhookSecret,
    });
  }, [metadata.payment]);

  const updateMetadata = useMutation({
    mutationFn: async ({
      patch,
      successMessage,
    }: {
      patch: Partial<OrganizationMetadata>;
      successMessage: string;
    }) => {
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

      return { data, successMessage };
    },
    onSuccess: ({ successMessage }) => {
      showSuccess(successMessage);
    },
    onError: (error) => {
      showError(error instanceof Error ? error.message : "Failed to update settings");
    },
  });

  const frontendBaseUrl = window.location.origin.replace(/\/$/, "");
  const publicOrderUrl = organization?.slug ? `${frontendBaseUrl}/${organization.slug}/order` : "";
  const publicApiBaseUrl = `${runtimeApiBaseUrl.replace(/\/$/, "")}/api/public`;
  const paymentWebhookUrl = organization
    ? `${publicApiBaseUrl}/payments/sepay-webhook/${organization.id}`
    : `${publicApiBaseUrl}/payments/sepay-webhook/{organizationId}`;

  const toggleDriveConnection = () => {
    updateMetadata.mutate({
      patch: {
        integrations: {
          googleDriveConnected: !metadata.integrations.googleDriveConnected,
        },
      },
      successMessage: "Đã cập nhật cài đặt hệ thống",
    });
  };

  const savePaymentConfig = () => {
    updateMetadata.mutate({
      patch: {
        payment: {
          provider: "sepay",
          bankCode: paymentForm.bankCode.trim(),
          bankAccount: paymentForm.bankAccount.trim(),
          accountName: paymentForm.accountName.trim(),
          qrTemplate: paymentForm.qrTemplate.trim() || "compact",
          webhookSecret: paymentForm.webhookSecret.trim(),
        },
      },
      successMessage: "Đã cập nhật cấu hình SePay cho workspace",
    });
  };

  const copyText = async (value: string) => {
    await navigator.clipboard.writeText(value);
    showSuccess("Đã sao chép");
  };

  return (
    <div className="py-4 space-y-4">
      <PageBreadcrumb
        items={[
          { label: "Cấu hình", to: "/settings/organization" },
          { label: "Tích hợp & thanh toán" },
        ]}
      />
      <PageHeader
        eyebrow="Quản trị"
        title="Tích hợp và cài đặt thanh toán"
        description="Trevo đang dùng SePay QR + webhook cho public order và thanh toán gateway tại POS. Cấu hình theo từng workspace giúp tách riêng tài khoản ngân hàng và secret thanh toán."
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
              Trạng thái tích hợp này phục vụ mục đích demo. Cho thấy cách Trevo hiển thị cài đặt
              hệ thống cấp tổ chức mà chưa cần thêm module tài liệu riêng.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={toggleDriveConnection}
            disabled={updateMetadata.isPending}
          >
            {metadata.integrations.googleDriveConnected
              ? "Ngắt kết nối"
              : "Kết nối Google Drive"}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Trang đặt hàng công khai</CardTitle>
          <p className="text-sm text-muted-foreground">
            Đây là link khách hàng tự vào để tạo public order và thanh toán qua QR SePay.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input value={publicOrderUrl || `${frontendBaseUrl}/your-org/order`} readOnly />
            <Button
              variant="outline"
              size="icon"
              onClick={() => copyText(publicOrderUrl || `${frontendBaseUrl}/your-org/order`)}
              disabled={!publicOrderUrl}
            >
              <Copy className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => window.open(publicOrderUrl, "_blank", "noopener,noreferrer")}
              disabled={!publicOrderUrl}
            >
              <ExternalLink className="size-4" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Mẫu route: <code>/{`{slug}`}/order</code>. Slug hiện tại:{" "}
            <strong>{organization?.slug ?? "chưa có slug"}</strong>
          </p>
        </CardContent>
      </Card>

      <Card className="border-amber-200 bg-amber-50/30 shadow-sm shadow-black/[0.02] dark:border-amber-800/50 dark:bg-amber-950/10">
        <CardHeader className="space-y-3">
          <CardTitle className="text-base">Cấu hình SePay theo workspace</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Phương thức thanh toán công khai</Label>
            <Input value="SePay QR + webhook" readOnly />
            <p className="text-xs text-muted-foreground">
              Trevo hiển thị QR chuyển khoản và đổi trạng thái đơn hàng khi webhook SePay báo giao
              dịch thành công.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="payment-bank-code">Ngân hàng</Label>
              <Input
                id="payment-bank-code"
                placeholder="Ví dụ: MBBank"
                value={paymentForm.bankCode}
                onChange={(event) =>
                    setPaymentForm((current) => ({
                      ...current,
                      bankCode: event.target.value,
                    }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="payment-bank-account">Số tài khoản</Label>
              <Input
                id="payment-bank-account"
                placeholder="Tài khoản nhận tiền"
                value={paymentForm.bankAccount}
                onChange={(event) =>
                    setPaymentForm((current) => ({
                      ...current,
                      bankAccount: event.target.value,
                    }))
                }
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="payment-account-name">Tên chủ tài khoản</Label>
              <Input
                id="payment-account-name"
                placeholder="Tên in hoa không dấu"
                value={paymentForm.accountName}
                onChange={(event) =>
                    setPaymentForm((current) => ({
                      ...current,
                      accountName: event.target.value,
                    }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="payment-qr-template">QR template</Label>
              <Input
                id="payment-qr-template"
                placeholder="compact"
                value={paymentForm.qrTemplate}
                onChange={(event) =>
                    setPaymentForm((current) => ({
                      ...current,
                      qrTemplate: event.target.value,
                    }))
                }
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="payment-webhook-secret">Webhook secret</Label>
            <div className="flex gap-2">
              <Input
                id="payment-webhook-secret"
                type={showWebhookSecret ? "text" : "password"}
                placeholder="Nhập secret đúng với cấu hình trên SePay Dashboard"
                value={paymentForm.webhookSecret}
                onChange={(event) =>
                    setPaymentForm((current) => ({
                      ...current,
                      webhookSecret: event.target.value,
                    }))
                }
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setShowWebhookSecret((current) => !current)}
              >
                {showWebhookSecret ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Trevo sẽ so khớp secret này với header Authorization từ webhook SePay của workspace
              hiện tại.
            </p>
          </div>

          <div className="p-4 border rounded-2xl border-border/70 bg-muted/15">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Webhook className="size-4" />
              SePay webhook URL theo workspace
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              SePay sẽ gọi server-to-server vào URL này để Trevo xác nhận giao dịch và cập nhật
              paymentStatus cho đúng organization.
            </p>
            <div className="flex gap-2 mt-3">
              <Input value={paymentWebhookUrl} readOnly />
              <Button variant="outline" size="icon" onClick={() => copyText(paymentWebhookUrl)}>
                <Copy className="size-4" />
              </Button>
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={savePaymentConfig} disabled={!organization || updateMetadata.isPending}>
              <Save className="mr-2 size-4" />
              Lưu cấu hình SePay
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  AlertTriangle,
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
      successMessage: "Da cap nhat cai dat he thong",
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
      successMessage: "Da cap nhat cau hinh SePay cho workspace",
    });
  };

  const copyText = async (value: string) => {
    await navigator.clipboard.writeText(value);
    showSuccess("Da sao chep");
  };

  return (
    <div className="space-y-4 py-4">
      <PageBreadcrumb
        items={[
          { label: "Cai dat", to: "/settings/organization" },
          { label: "Tich hop & thanh toan" },
        ]}
      />
      <PageHeader
        eyebrow="He thong"
        title="Tich hop va cai dat thanh toan"
        description="Trevo dang dung SePay QR + webhook cho public order va thanh toan gateway tai POS. Cau hinh theo tung workspace giup tach rieng tai khoan ngan hang va secret thanh toan."
      />

      <ApiKeysManager
        title="Tich hop API key ben ngoai"
        description="Cap phat va thu hoi khoa truy cap cho trang dich, doi tac hoac script dong bo du lieu ben ngoai."
      />

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base">Google Drive</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Luu trang thai tich hop tai metadata cua to chuc de phuc vu demo he thong.
              </p>
            </div>
            <Badge variant={metadata.integrations.googleDriveConnected ? "default" : "secondary"}>
              {metadata.integrations.googleDriveConnected ? "Da ket noi" : "Chua ket noi"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3 text-sm text-muted-foreground">
            <HardDrive className="mt-0.5 size-5" />
            <p>
              Trang thai tich hop nay phuc vu muc dich demo. Cho thay cach Trevo hien thi cai dat
              he thong cap to chuc ma chua can them module tai lieu rieng.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={toggleDriveConnection}
            disabled={updateMetadata.isPending}
          >
            {metadata.integrations.googleDriveConnected
              ? "Ngat ket noi"
              : "Ket noi Google Drive"}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Trang dat hang cong khai</CardTitle>
          <p className="text-sm text-muted-foreground">
            Day la link khach hang tu vao de tao public order va thanh toan qua QR SePay.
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
            Mau route: <code>/{`{slug}`}/order</code>. Slug hien tai:{" "}
            <strong>{organization?.slug ?? "chua co slug"}</strong>
          </p>
        </CardContent>
      </Card>

      <Card className="border-amber-200 bg-amber-50/30 shadow-sm shadow-black/[0.02] dark:border-amber-800/50 dark:bg-amber-950/10">
        <CardHeader className="space-y-3">
          <CardTitle className="text-base">Cau hinh SePay theo workspace</CardTitle>
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-medium">Moi workspace co the dung tai khoan ngan hang rieng</p>
              <p className="mt-0.5 text-xs">
                Neu de trong cac truong ben duoi, Trevo se fallback sang bien moi truong deploy.
                Tuy nhien, de dung multi-org dung nghia, ban nen cau hinh ngan hang va webhook
                secret theo tung workspace.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Phuong thuc thanh toan cong khai</Label>
            <Input value="SePay QR + webhook" readOnly />
            <p className="text-xs text-muted-foreground">
              Trevo hien thi QR chuyen khoan va doi trang thai don hang khi webhook SePay bao giao
              dich thanh cong.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="payment-bank-code">Ngan hang</Label>
              <Input
                id="payment-bank-code"
                placeholder="Vi du: MBBank"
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
              <Label htmlFor="payment-bank-account">So tai khoan</Label>
              <Input
                id="payment-bank-account"
                placeholder="Tai khoan nhan tien"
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
              <Label htmlFor="payment-account-name">Ten chu tai khoan</Label>
              <Input
                id="payment-account-name"
                placeholder="Ten in hoa khong dau"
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
                placeholder="Nhap secret dung voi cau hinh tren SePay Dashboard"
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
              Trevo se so khop secret nay voi header Authorization tu webhook SePay cua workspace
              hien tai.
            </p>
          </div>

          <div className="rounded-2xl border border-border/70 bg-muted/15 p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Webhook className="size-4" />
              SePay webhook URL theo workspace
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              SePay se goi server-to-server vao URL nay de Trevo xac nhan giao dich va cap nhat
              paymentStatus cho dung organization.
            </p>
            <div className="mt-3 flex gap-2">
              <Input value={paymentWebhookUrl} readOnly />
              <Button variant="outline" size="icon" onClick={() => copyText(paymentWebhookUrl)}>
                <Copy className="size-4" />
              </Button>
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={savePaymentConfig} disabled={!organization || updateMetadata.isPending}>
              <Save className="mr-2 size-4" />
              Luu cau hinh SePay
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Copy, HardDrive, Landmark, Webhook } from "lucide-react";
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
      toast.success("System settings updated");
      setFieldErrors({});
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to update settings");
    },
  });

  const metadata = parseOrganizationMetadata(organization?.metadata);
  const paymentWebhookUrl = `${import.meta.env.VITE_API_BASE_URL ?? window.location.origin.replace(/\/$/, "")}/api/public/payments/mock-callback`;

  const onSavePayment = () => {
    const parsed = organizationPaymentFormSchema.safeParse(form);
    if (!parsed.success) {
      setFieldErrors(getFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    updateMutation.mutate({
      payment: {
        bankName: form.bankName.trim(),
        accountNumber: form.accountNumber.trim(),
        accountHolder: form.accountHolder.trim(),
        webhookSecret: form.webhookSecret.trim(),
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

  const copyWebhookUrl = async () => {
    await navigator.clipboard.writeText(paymentWebhookUrl);
    toast.success("Webhook URL copied");
  };

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="System"
        title="Integrations and payment settings"
        description="Control external access, demo integrations, and payment configuration without leaving the workspace."
      />

      <ApiKeysManager
        title="API key external integration"
        description="Cap phat va thu hoi khoa truy cap cho landing page, doi tac, hoac script dong bo du lieu ben ngoai."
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
              {metadata.integrations.googleDriveConnected ? "Connected" : "Not connected"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3 text-sm text-muted-foreground">
            <HardDrive className="mt-0.5 size-5" />
            <p>
              This integration state is demo-oriented. It shows how Trevo can expose organization-level
              system settings without adding a dedicated document module yet.
            </p>
          </div>
          <Button variant="outline" onClick={toggleDriveConnection} disabled={updateMutation.isPending}>
            {metadata.integrations.googleDriveConnected ? "Disconnect" : "Connect Google Drive"}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Payment configuration</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="payment-bank">Bank</Label>
              <Input
                id="payment-bank"
                value={form.bankName}
                onChange={(event) => setForm((current) => ({ ...current, bankName: event.target.value }))}
                placeholder="BIDV - Ngan hang thu huong"
              />
              {fieldErrors.bankName ? <p className="text-xs text-destructive">{fieldErrors.bankName}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="payment-holder">Account holder</Label>
              <Input
                id="payment-holder"
                value={form.accountHolder}
                onChange={(event) => setForm((current) => ({ ...current, accountHolder: event.target.value }))}
                placeholder="TEN CHU TAI KHOAN"
              />
              {fieldErrors.accountHolder ? <p className="text-xs text-destructive">{fieldErrors.accountHolder}</p> : null}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="payment-account-number">Account number</Label>
              <Input
                id="payment-account-number"
                value={form.accountNumber}
                onChange={(event) => setForm((current) => ({ ...current, accountNumber: event.target.value }))}
                placeholder="So tai khoan nhan tien"
              />
              {fieldErrors.accountNumber ? <p className="text-xs text-destructive">{fieldErrors.accountNumber}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="payment-webhook-secret">Webhook secret</Label>
              <Input
                id="payment-webhook-secret"
                type="password"
                value={form.webhookSecret}
                onChange={(event) => setForm((current) => ({ ...current, webhookSecret: event.target.value }))}
                placeholder="Nhap secret key cho gateway demo"
              />
              {fieldErrors.webhookSecret ? <p className="text-xs text-destructive">{fieldErrors.webhookSecret}</p> : null}
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-muted/15 p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Webhook className="size-4" />
              Demo payment webhook
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Trevo currently uses a mock callback endpoint for serious-demo payment verification.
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
              {updateMutation.isPending ? "Dang luu..." : "Luu thay doi"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

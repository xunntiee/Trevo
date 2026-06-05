import { useMemo } from "react";
import { useMutation } from "@tanstack/react-query";
import { AlertTriangle, Copy, ExternalLink, HardDrive, Webhook } from "lucide-react";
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

  const organization = useMemo(
    () => ((activeOrg ?? orgs?.[0]) as WorkspaceOrganization | undefined),
    [activeOrg, orgs],
  );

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
      showSuccess("Đã cập nhật cài đặt hệ thống");
    },
    onError: (error) => {
      showError(error instanceof Error ? error.message : "Failed to update settings");
    },
  });

  const metadata = parseOrganizationMetadata(organization?.metadata);
  const frontendBaseUrl = window.location.origin.replace(/\/$/, "");
  const publicOrderUrl = organization?.slug ? `${frontendBaseUrl}/${organization.slug}/order` : "";
  const publicApiBaseUrl = `${runtimeApiBaseUrl.replace(/\/$/, "")}/api/public`;
  const paymentReturnUrl = `${publicApiBaseUrl}/payments/vnpay-return`;
  const paymentIpnUrl = `${publicApiBaseUrl}/payments/vnpay-ipn`;

  const toggleDriveConnection = () => {
    updateMutation.mutate({
      integrations: {
        googleDriveConnected: !metadata.integrations.googleDriveConnected,
      },
    });
  };

  const copyText = async (value: string) => {
    await navigator.clipboard.writeText(value);
    showSuccess("Đã sao chép");
  };

  return (
    <div className="space-y-4 py-4">
      <PageBreadcrumb
        items={[
          { label: "Cài đặt", to: "/settings/organization" },
          { label: "Tích hợp & thanh toán" },
        ]}
      />
      <PageHeader
        eyebrow="Hệ thống"
        title="Tích hợp và cài đặt thanh toán"
        description="Trevo hiện chỉ giữ một luồng thanh toán công khai duy nhất là VNPAY sandbox để tránh trùng lặp giữa chuyển khoản và cổng thanh toán."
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
              Trạng thái tích hợp này phục vụ mục đích demo. Cho thấy cách Trevo hiển thị cài đặt hệ
              thống cấp tổ chức mà chưa cần thêm module tài liệu riêng.
            </p>
          </div>
          <Button variant="outline" onClick={toggleDriveConnection} disabled={updateMutation.isPending}>
            {metadata.integrations.googleDriveConnected ? "Ngắt kết nối" : "Kết nối Google Drive"}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Trang đặt hàng công khai</CardTitle>
          <p className="text-sm text-muted-foreground">
            Đây là link khách hàng tự vào để tạo public order và đi qua luồng VNPAY sandbox.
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
          <CardTitle className="text-base">Cấu hình VNPAY</CardTitle>
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-medium">Bank transfer đã được loại bỏ</p>
              <p className="mt-0.5 text-xs">
                Public order và thanh toán công khai giờ chỉ còn VNPAY sandbox. Để thanh toán live,
                cần cấu hình VNPAY_TMN_CODE, VNPAY_HASH_SECRET và public URL cho backend.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Phương thức thanh toán công khai</Label>
            <Input value="VNPAY sandbox" readOnly />
            <p className="text-xs text-muted-foreground">
              Trevo sẽ redirect khách sang VNPAY và đổi trạng thái đơn hàng qua return/IPN.
            </p>
          </div>

          <div className="rounded-2xl border border-border/70 bg-muted/15 p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Webhook className="size-4" />
              VNPAY return URL
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Browser của khách sẽ quay về URL này sau khi thanh toán xong trên VNPAY sandbox.
            </p>
            <div className="mt-3 flex gap-2">
              <Input value={paymentReturnUrl} readOnly />
              <Button variant="outline" size="icon" onClick={() => copyText(paymentReturnUrl)}>
                <Copy className="size-4" />
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-muted/15 p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Webhook className="size-4" />
              VNPAY IPN URL
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              VNPAY sẽ gọi server-to-server vào URL này để Trevo cập nhật paymentStatus chính xác.
            </p>
            <div className="mt-3 flex gap-2">
              <Input value={paymentIpnUrl} readOnly />
              <Button variant="outline" size="icon" onClick={() => copyText(paymentIpnUrl)}>
                <Copy className="size-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

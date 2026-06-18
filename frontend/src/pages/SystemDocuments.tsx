import { BookText, ExternalLink, Globe, Link2, ReceiptText, ServerCog } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { showSuccess } from "@/lib/toast-helpers";
import { runtimeApiBaseUrl } from "@/lib/runtime-base-url";

export default function SystemDocumentsPage() {
  const { data: activeOrg } = authClient.useActiveOrganization();
  const { data: orgs } = authClient.useListOrganizations();
  const organization = activeOrg ?? orgs?.[0];
  const apiBaseUrl = runtimeApiBaseUrl;
  const frontendBaseUrl = window.location.origin;
  const publicOrderUrl = `${frontendBaseUrl}/${organization?.slug ?? "your-org"}/order`;

  const copyValue = async (value: string, label: string) => {
    await navigator.clipboard.writeText(value);
    showSuccess(`Đã sao chép ${label}`);
  };

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Quản trị"
        title="Tài liệu và tham chiếu"
        description="Tập hợp liên kết vận hành, tài liệu tham khảo demo và endpoint sao chép nhanh cho tổ chức hiện tại."
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Tài nguyên demo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ResourceRow
              icon={Globe}
              label="Trang đặt hàng công khai"
              value={publicOrderUrl}
              onCopy={() => copyValue(publicOrderUrl, "Public order URL")}
            />
            <ResourceRow
              icon={ServerCog}
              label="Backend API"
              value={`${apiBaseUrl}/api/v1`}
              onCopy={() => copyValue(`${apiBaseUrl}/api/v1`, "Backend API URL")}
            />
            <ResourceRow
              icon={Link2}
              label="API sản phẩm bên ngoài"
              value={`${apiBaseUrl}/api/external/products`}
              onCopy={() => copyValue(`${apiBaseUrl}/api/external/products`, "External API URL")}
            />
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Tài liệu vận hành</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <InfoRow
              icon={BookText}
              title="Danh sách khởi động"
              description="Docker Compose, database migration, seed/reset data và luồng demo để bảo vệ hoặc trình bày với stakeholder."
            />
            <InfoRow
              icon={ReceiptText}
              title="Hóa đơn và đặt hàng công khai"
              description="Trevo hiện có trang in hóa đơn và luồng đặt hàng công khai để mô phỏng nghiệp vụ bán hàng ngoài hệ thống."
            />
            <InfoRow
              icon={ExternalLink}
              title="Tích hợp bên ngoài"
              description="API key được quản lý trong Cài đặt hệ thống và hỗ trợ luồng tích hợp bên thứ ba ở mức demo."
            />
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Ghi chú demo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            Trang này không thay thế module quản lý tài liệu. Nó đóng vai trò bảng tham chiếu không gian làm việc để giúp bạn mở nhanh các URL, endpoint và ghi chú quan trọng trong quá trình demo.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-border/70 bg-muted/15 p-4">
              <p className="font-medium text-foreground">Tổ chức hiện tại</p>
              <p className="mt-1">{organization?.name ?? "Trevo Workspace"}</p>
              <p className="text-xs">Slug: {organization?.slug ?? "-"}</p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-muted/15 p-4">
              <p className="font-medium text-foreground">Lưu ý nhanh</p>
              <p className="mt-1">Nếu dữ liệu demo bị lệch, chạy lại `npm run demo:reset` và `npm run demo:seed`.</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ResourceRow({
  icon: Icon,
  label,
  value,
  onCopy,
}: {
  icon: typeof Globe;
  label: string;
  value: string;
  onCopy: () => void;
}) {
  return (
    <div className="rounded-2xl border border-border/70 p-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-medium">
        <Icon className="size-4" />
        {label}
      </div>
      <div className="flex gap-2">
        <Input value={value} readOnly />
        <Button variant="outline" onClick={onCopy}>
          Sao chép
        </Button>
      </div>
    </div>
  );
}

function InfoRow({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof BookText;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-border/70 p-4">
      <div className="rounded-full bg-muted p-2">
        <Icon className="size-4" />
      </div>
      <div>
        <p className="font-medium text-foreground">{title}</p>
        <p className="mt-1">{description}</p>
      </div>
    </div>
  );
}

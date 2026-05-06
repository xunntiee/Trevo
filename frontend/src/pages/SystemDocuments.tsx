import { BookText, ExternalLink, Globe, Link2, ReceiptText, ServerCog } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export default function SystemDocumentsPage() {
  const { data: activeOrg } = authClient.useActiveOrganization();
  const { data: orgs } = authClient.useListOrganizations();
  const organization = activeOrg ?? orgs?.[0];
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000";
  const frontendBaseUrl = window.location.origin;
  const publicOrderUrl = `${frontendBaseUrl}/${organization?.slug ?? "your-org"}/order`;

  const copyValue = async (value: string, label: string) => {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  };

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="System"
        title="Documents and references"
        description="Collect operational links, demo references, and quick-copy endpoints for the current workspace."
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Tai nguyen demo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ResourceRow
              icon={Globe}
              label="Public order page"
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
              label="External API products"
              value={`${apiBaseUrl}/api/external/products`}
              onCopy={() => copyValue(`${apiBaseUrl}/api/external/products`, "External API URL")}
            />
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Tai lieu van hanh</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <InfoRow
              icon={BookText}
              title="Startup checklist"
              description="Docker Compose, database migration, seed/reset data, va luong demo de bao ve hoac trinh bay voi stakeholder."
            />
            <InfoRow
              icon={ReceiptText}
              title="Invoice and public order"
              description="Trevo hien co invoice print page va public order flow de mo phong nghiep vu ban hang ngoai he thong."
            />
            <InfoRow
              icon={ExternalLink}
              title="External integration"
              description="API key duoc quan ly trong Cai dat he thong va ho tro luong third-party integration o muc serious demo."
            />
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Ghi chu demo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            Trang nay khong thay the document management module. No dong vai tro workspace reference panel de giup ban mo nhanh cac URL, endpoint, va note quan trong trong qua trinh demo.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-border/70 bg-muted/15 p-4">
              <p className="font-medium text-foreground">To chuc hien tai</p>
              <p className="mt-1">{organization?.name ?? "Trevo Workspace"}</p>
              <p className="text-xs">Slug: {organization?.slug ?? "-"}</p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-muted/15 p-4">
              <p className="font-medium text-foreground">Quick reminder</p>
              <p className="mt-1">Neu du lieu demo bi lech, chay lai `npm run demo:reset` va `npm run demo:seed`.</p>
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
          Copy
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

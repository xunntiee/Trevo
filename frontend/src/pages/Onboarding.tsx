import { useState, useEffect } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export default function OnboardingPage() {
  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [orgLogo, setOrgLogo] = useState("");
  const [userEditedSlug, setUserEditedSlug] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data, error } = await authClient.organization.create({
        name: orgName,
        slug: orgSlug,
        metadata: orgLogo ? { logo: orgLogo } : undefined,
        logo: orgLogo || undefined,
      });

      if (error) {
        toast.error(error.message || "Không thể tạo không gian làm việc");
      } else if (data) {
        // Automatically set as active organization
        await authClient.organization.setActive({ organizationId: data.id });
        toast.success("Tạo không gian làm việc thành công!");
        window.location.href = "/";
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Auto-generate slug from name fluidly
  useEffect(() => {
    if (!userEditedSlug) {
      setOrgSlug(
        orgName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)+/g, ""),
      );
    }
  }, [orgName, userEditedSlug]);

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10 bg-gray-50 dark:bg-zinc-950">
      <div className="w-full max-w-md">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Tạo không gian làm việc</CardTitle>
            <CardDescription>
              Thiết lập không gian làm việc (tổ chức) mới. Bạn có thể thêm
              thành viên sau.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateOrg} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="orgName">Tên không gian làm việc</Label>
                <Input
                  id="orgName"
                  placeholder="VD: Công ty ABC"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="orgSlug">Đường dẫn URL</Label>
                <Input
                  id="orgSlug"
                  placeholder="acme-corp"
                  value={orgSlug}
                  onChange={(e) => {
                    setOrgSlug(e.target.value);
                    setUserEditedSlug(true);
                  }}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="orgLogo">URL logo (không bắt buộc)</Label>
                <Input
                  id="orgLogo"
                  placeholder="https://example.com/logo.png"
                  value={orgLogo}
                  onChange={(e) => setOrgLogo(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Đang tạo..." : "Tạo không gian làm việc"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

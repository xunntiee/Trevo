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
        toast.error(error.message || "Failed to create setup your workspace");
      } else if (data) {
        // Automatically set as active organization
        await authClient.organization.setActive({ organizationId: data.id });
        toast.success("Workspace created successfully!");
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
            <CardTitle className="text-2xl">Create a Workspace</CardTitle>
            <CardDescription>
              Let's set up a new workspace (Organization). You can add team
              members later.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateOrg} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="orgName">Workspace Name</Label>
                <Input
                  id="orgName"
                  placeholder="e.g. Acme Corporation"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="orgSlug">Workspace URL Slug</Label>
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
                <Label htmlFor="orgLogo">Workspace Logo URL (Optional)</Label>
                <Input
                  id="orgLogo"
                  placeholder="https://example.com/logo.png"
                  value={orgLogo}
                  onChange={(e) => setOrgLogo(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Creating workspace..." : "Create Workspace"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

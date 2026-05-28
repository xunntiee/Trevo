import { useState, useEffect } from "react";
import { authClient } from "@/lib/auth-client";
import { Badge } from "@/components/ui/badge";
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

type UserInvitation = {
  id: string;
  organizationId: string;
  organizationName?: string;
  role: "member" | "owner" | "admin" | string;
  status: "pending" | "accepted" | "rejected" | "canceled" | string;
  expiresAt?: string | Date | null;
  createdAt?: string | Date | null;
};

const invitationApi = authClient.organization as typeof authClient.organization & {
  listUserInvitations: () => Promise<{ data?: UserInvitation[]; error?: { message?: string } }>;
  acceptInvitation: (input: {
    invitationId: string;
  }) => Promise<{ data?: unknown; error?: { message?: string } }>;
  rejectInvitation: (input: {
    invitationId: string;
  }) => Promise<{ data?: unknown; error?: { message?: string } }>;
};

function formatDateLabel(value: string | Date | null | undefined) {
  if (!value) {
    return "-";
  }

  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "-";
  }

  return parsed.toLocaleDateString();
}

export default function OnboardingPage() {
  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [orgLogo, setOrgLogo] = useState("");
  const [userEditedSlug, setUserEditedSlug] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingInvitations, setLoadingInvitations] = useState(true);
  const [invitationActionId, setInvitationActionId] = useState<string | null>(null);
  const [invitations, setInvitations] = useState<UserInvitation[]>([]);

  const loadInvitations = async () => {
    const { data, error } = await invitationApi.listUserInvitations();
    if (error) {
      throw new Error(error.message || "Không thể tải lời mời");
    }

    setInvitations((data ?? []).filter((item) => item.status === "pending"));
  };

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

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const { data, error } = await invitationApi.listUserInvitations();
        if (!active) {
          return;
        }

        if (error) {
          throw new Error(error.message || "Không thể tải lời mời");
        }

        setInvitations((data ?? []).filter((item) => item.status === "pending"));
      } catch (error) {
        if (active) {
          toast.error(error instanceof Error ? error.message : "Không thể tải lời mời");
        }
      } finally {
        if (active) {
          setLoadingInvitations(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleAcceptInvitation = async (invitationId: string) => {
    setInvitationActionId(invitationId);
    try {
      const { error } = await invitationApi.acceptInvitation({ invitationId });
      if (error) {
        throw new Error(error.message || "Không thể chấp nhận lời mời");
      }

      toast.success("Đã tham gia workspace");
      window.location.href = "/";
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể chấp nhận lời mời");
      setInvitationActionId(null);
    }
  };

  const handleRejectInvitation = async (invitationId: string) => {
    setInvitationActionId(invitationId);
    try {
      const { error } = await invitationApi.rejectInvitation({ invitationId });
      if (error) {
        throw new Error(error.message || "Không thể từ chối lời mời");
      }

      await loadInvitations();
      toast.success("Đã từ chối lời mời");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể từ chối lời mời");
    } finally {
      setInvitationActionId(null);
    }
  };

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10 bg-gray-50 dark:bg-zinc-950">
      <div className="w-full max-w-md">
        {loadingInvitations ? (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-xl">Đang tải lời mời...</CardTitle>
            </CardHeader>
          </Card>
        ) : invitations.length > 0 ? (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-2xl">Lời mời tham gia workspace</CardTitle>
              <CardDescription>
                Bạn đã được mời tham gia workspace. Có thể chấp nhận hoặc từ chối ngay tại đây.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {invitations.map((invitation) => {
                const isWorking = invitationActionId === invitation.id;

                return (
                  <div key={invitation.id} className="rounded-xl border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">{invitation.organizationName ?? invitation.organizationId}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Vai trò: {invitation.role} | Hết hạn: {formatDateLabel(invitation.expiresAt)}
                        </p>
                      </div>
                      <Badge variant="outline">{invitation.status}</Badge>
                    </div>

                    <div className="mt-3 flex gap-2">
                      <Button disabled={isWorking} onClick={() => handleAcceptInvitation(invitation.id)}>
                        {isWorking ? "Đang xử lý..." : "Chấp nhận"}
                      </Button>
                      <Button
                        variant="outline"
                        disabled={isWorking}
                        onClick={() => handleRejectInvitation(invitation.id)}
                      >
                        Từ chối
                      </Button>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ) : null}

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
                {orgSlug && (
                  <p className="text-xs text-muted-foreground">
                    Trang đặt hàng: <span className="font-medium text-foreground">/{orgSlug}/order</span>
                  </p>
                )}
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

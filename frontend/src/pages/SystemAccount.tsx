import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ArrowLeftRight, KeyRound, ShieldAlert, UserRound } from "lucide-react";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { useNavigate } from "react-router-dom";
import { authClient } from "@/lib/auth-client";
import { accountProfileFormSchema } from "@/lib/form-schemas";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type WorkspaceOrganization = {
  id: string;
  name: string;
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

function validateStrongPassword(password: string): string | null {
  if (password.length < 12) {
    return "Mật khẩu mới phải có ít nhất 12 ký tự.";
  }
  if (!/[a-z]/.test(password)) {
    return "Mật khẩu mới phải có ít nhất 1 chữ thường.";
  }
  if (!/[A-Z]/.test(password)) {
    return "Mật khẩu mới phải có ít nhất 1 chữ hoa.";
  }
  if (!/[0-9]/.test(password)) {
    return "Mật khẩu mới phải có ít nhất 1 chữ số.";
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return "Mật khẩu mới phải có ít nhất 1 ký tự đặc biệt.";
  }
  return null;
}

export default function SystemAccountPage() {
  const navigate = useNavigate();
  const { data: session } = authClient.useSession();
  const { data: activeOrg } = authClient.useActiveOrganization();
  const { data: orgs } = authClient.useListOrganizations();

  const organization = useMemo(
    () => ((activeOrg ?? orgs?.[0]) as WorkspaceOrganization | undefined),
    [activeOrg, orgs],
  );

  const [name, setName] = useState("");
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [leaveOpen, setLeaveOpen] = useState(false);

  const [prevSessionName, setPrevSessionName] = useState<string | undefined>(undefined);

  if (session?.user?.name !== prevSessionName) {
    setName(session?.user?.name ?? "");
    setPrevSessionName(session?.user?.name);
  }

  const profileMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await authClient.updateUser({
        name: name.trim(),
      });

      if (error) {
        throw new Error(error.message || "Failed to update profile");
      }

      return data;
    },
    onSuccess: () => {
      showSuccess("Đã cập nhật hồ sơ");
      setProfileErrors({});
    },
    onError: (error) => {
      showError(error instanceof Error ? error.message : "Failed to update profile");
    },
  });

  const passwordMutation = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
        revokeOtherSessions: true,
      });

      if (error) {
        throw new Error(error.message || "Failed to change password");
      }
    },
    onSuccess: () => {
      showSuccess("Đã cập nhật mật khẩu");
      setPasswordErrors({});
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    },
    onError: (error) => {
      showError(error instanceof Error ? error.message : "Failed to change password");
    },
  });

  const leaveMutation = useMutation({
    mutationFn: async () => {
      if (!organization) {
        throw new Error("Missing organization context");
      }

      const { error } = await authClient.organization.leave({
        organizationId: organization.id,
      });

      if (error) {
        throw new Error(error.message || "Failed to leave organization");
      }
    },
    onSuccess: () => {
      showSuccess("Đã rời khỏi tổ chức");
      setLeaveOpen(false);
      navigate("/");
    },
    onError: (error) => {
      showError(error instanceof Error ? error.message : "Failed to leave organization");
    },
  });

  const onSaveProfile = () => {
    const parsed = accountProfileFormSchema.safeParse({ name });
    if (!parsed.success) {
      setProfileErrors(getFieldErrors(parsed.error));
      return;
    }

    setProfileErrors({});
    profileMutation.mutate();
  };

  const onChangePassword = () => {
    const nextErrors: Record<string, string> = {};

    if (!passwordForm.currentPassword.trim()) {
      nextErrors.currentPassword = "Vui lòng nhập mật khẩu hiện tại.";
    }

    const passwordError = validateStrongPassword(passwordForm.newPassword);
    if (passwordError) {
      nextErrors.newPassword = passwordError;
    }

    if (!passwordForm.confirmPassword.trim()) {
      nextErrors.confirmPassword = "Vui lòng xác nhận mật khẩu mới.";
    } else if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      nextErrors.confirmPassword = "Mật khẩu xác nhận không khớp.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setPasswordErrors(nextErrors);
      return;
    }

    setPasswordErrors({});
    passwordMutation.mutate();
  };

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Hệ thống"
        title="Tài khoản và truy cập"
        description="Cập nhật hồ sơ hiển thị, xoay vòng thông tin đăng nhập và quản lý tư cách thành viên trong tổ chức."
      />

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Thông tin cá nhân</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="account-name">Họ và tên</Label>
              <Input
                id="account-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Tên hiển thị"
              />
              {profileErrors.name ? <p className="text-xs text-destructive">{profileErrors.name}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="account-email">Email</Label>
              <Input id="account-email" value={session?.user?.email ?? ""} disabled />
              <p className="text-xs text-muted-foreground">Email không thể thay đổi trong phạm vi demo hiện tại.</p>
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={onSaveProfile} disabled={profileMutation.isPending}>
              <UserRound className="mr-2 size-4" />
              {profileMutation.isPending ? "Đang lưu..." : "Lưu thay đổi"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Bảo mật</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="current-password">Mật khẩu hiện tại</Label>
            <Input
              id="current-password"
              type="password"
              value={passwordForm.currentPassword}
              onChange={(event) =>
                setPasswordForm((current) => ({ ...current, currentPassword: event.target.value }))
              }
            />
            {passwordErrors.currentPassword ? (
              <p className="text-xs text-destructive">{passwordErrors.currentPassword}</p>
            ) : null}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="new-password">Mật khẩu mới</Label>
              <Input
                id="new-password"
                type="password"
                value={passwordForm.newPassword}
                onChange={(event) =>
                  setPasswordForm((current) => ({ ...current, newPassword: event.target.value }))
                }
              />
              <p className="text-xs text-muted-foreground">
                Tối thiểu 12 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.
              </p>
              {passwordErrors.newPassword ? (
                <p className="text-xs text-destructive">{passwordErrors.newPassword}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Xác nhận mật khẩu mới</Label>
              <Input
                id="confirm-password"
                type="password"
                value={passwordForm.confirmPassword}
                onChange={(event) =>
                  setPasswordForm((current) => ({ ...current, confirmPassword: event.target.value }))
                }
              />
              {passwordErrors.confirmPassword ? (
                <p className="text-xs text-destructive">{passwordErrors.confirmPassword}</p>
              ) : null}
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={onChangePassword} disabled={passwordMutation.isPending}>
              <KeyRound className="mr-2 size-4" />
              {passwordMutation.isPending ? "Đang cập nhật..." : "Đổi mật khẩu"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-destructive/20 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base text-destructive">Rời tổ chức</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-2xl bg-destructive/5 p-4 text-sm text-muted-foreground">
            Rời khỏi tổ chức hiện tại sẽ xóa quyền truy cập của bạn với tất cả tài nguyên thuộc tổ chức này.
          </div>
          <p className="text-sm">
            Tổ chức hiện tại: <span className="font-semibold">{organization?.name ?? "-"}</span>
          </p>
          <div className="flex justify-start">
            <Button variant="destructive" onClick={() => setLeaveOpen(true)}>
              <ArrowLeftRight className="mr-2 size-4" />
              Rời tổ chức
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rời tổ chức hiện tại?</DialogTitle>
            <DialogDescription>
              Nếu bạn là chủ sở hữu duy nhất, hệ thống sẽ chặn thao tác này để bảo toàn quyền quản trị.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-muted-foreground">
            <ShieldAlert className="mb-2 size-4 text-destructive" />
            Bạn sẽ mất quyền truy cập vào khách hàng, đơn hàng, kho, dòng tiền và toàn bộ cấu hình hệ thống của tổ chức này.
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLeaveOpen(false)}>
              Huỷ
            </Button>
            <Button variant="destructive" onClick={() => leaveMutation.mutate()} disabled={leaveMutation.isPending}>
              {leaveMutation.isPending ? "Đang xử lý..." : "Xác nhận rời tổ chức"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

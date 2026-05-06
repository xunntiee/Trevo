import { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ArrowLeftRight, KeyRound, ShieldAlert, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { authClient } from "@/lib/auth-client";
import { accountPasswordFormSchema, accountProfileFormSchema } from "@/lib/form-schemas";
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

  useEffect(() => {
    setName(session?.user?.name ?? "");
  }, [session?.user?.name]);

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
      toast.success("Profile updated");
      setProfileErrors({});
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to update profile");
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
      toast.success("Password updated");
      setPasswordErrors({});
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to change password");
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
      toast.success("You left the current organization");
      setLeaveOpen(false);
      navigate("/");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to leave organization");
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
    const parsed = accountPasswordFormSchema.safeParse(passwordForm);
    if (!parsed.success) {
      setPasswordErrors(getFieldErrors(parsed.error));
      return;
    }

    setPasswordErrors({});
    passwordMutation.mutate();
  };

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="System"
        title="Account and access"
        description="Update your display profile, rotate credentials, and manage your membership inside the active workspace."
      />

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Thong tin ca nhan</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="account-name">Ho va ten</Label>
              <Input
                id="account-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ten hien thi"
              />
              {profileErrors.name ? <p className="text-xs text-destructive">{profileErrors.name}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="account-email">Email</Label>
              <Input id="account-email" value={session?.user?.email ?? ""} disabled />
              <p className="text-xs text-muted-foreground">Email khong the thay doi trong pham vi demo hien tai.</p>
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={onSaveProfile} disabled={profileMutation.isPending}>
              <UserRound className="mr-2 size-4" />
              {profileMutation.isPending ? "Dang luu..." : "Luu thay doi"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Bao mat</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="current-password">Mat khau hien tai</Label>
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
              <Label htmlFor="new-password">Mat khau moi</Label>
              <Input
                id="new-password"
                type="password"
                value={passwordForm.newPassword}
                onChange={(event) =>
                  setPasswordForm((current) => ({ ...current, newPassword: event.target.value }))
                }
              />
              {passwordErrors.newPassword ? (
                <p className="text-xs text-destructive">{passwordErrors.newPassword}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Xac nhan mat khau moi</Label>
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
              {passwordMutation.isPending ? "Dang cap nhat..." : "Doi mat khau"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-destructive/20 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base text-destructive">Roi to chuc</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-2xl bg-destructive/5 p-4 text-sm text-muted-foreground">
            Roi khoi workspace hien tai se xoa quyen truy cap cua ban voi tat ca tai nguyen thuoc to chuc nay.
          </div>
          <p className="text-sm">
            To chuc hien tai: <span className="font-semibold">{organization?.name ?? "-"}</span>
          </p>
          <div className="flex justify-start">
            <Button variant="destructive" onClick={() => setLeaveOpen(true)}>
              <ArrowLeftRight className="mr-2 size-4" />
              Roi to chuc
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Roi workspace hien tai?</DialogTitle>
            <DialogDescription>
              Neu ban la owner duy nhat, Better Auth se chan thao tac nay de bao toan quyen quan tri.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-muted-foreground">
            <ShieldAlert className="mb-2 size-4 text-destructive" />
            Ban se mat quyen truy cap vao khach hang, don hang, kho, cashflow va toan bo cau hinh he thong cua to chuc nay.
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLeaveOpen(false)}>
              Huy
            </Button>
            <Button variant="destructive" onClick={() => leaveMutation.mutate()} disabled={leaveMutation.isPending}>
              {leaveMutation.isPending ? "Dang xu ly..." : "Xac nhan roi to chuc"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

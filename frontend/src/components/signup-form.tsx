import { useState } from "react";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

type PendingInvitation = {
  id: string;
  status: string;
};

const invitationApi = authClient.organization as typeof authClient.organization & {
  listUserInvitations: () => Promise<{
    data?: PendingInvitation[];
    error?: { message?: string };
  }>;
};

export function SignupForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await authClient.signUp.email({
        email,
        password,
        name,
      });

      if (error) {
        showError(error.message || "Đăng ký thất bại");
        return;
      }

      showSuccess("Tạo tài khoản thành công");

      try {
        const { data: invitations, error: invitationError } =
          await invitationApi.listUserInvitations();

        if (invitationError) {
          throw new Error(invitationError.message || "Không thể tải lời mời workspace");
        }

        const hasPendingInvitations = (invitations ?? []).some(
          (invitation) => invitation.status === "pending",
        );

        window.location.replace(hasPendingInvitations ? "/onboarding" : "/");
      } catch (invitationFetchError) {
        console.warn(
          "Unable to load workspace invitations after sign-up",
          invitationFetchError,
        );
        window.location.replace("/onboarding");
      }
    } catch (err) {
      console.error(err);
      showError(
        err instanceof Error
          ? err.message
          : "Không thể kết nối đến máy chủ đăng ký",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="overflow-hidden">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form className="p-6 md:p-8" onSubmit={handleRegister}>
            <div className="flex flex-col gap-6">
              <div className="flex flex-col items-center text-center">
                <h1 className="text-2xl font-bold">Tạo tài khoản</h1>
                <p className="text-balance text-muted-foreground">
                  Nhập thông tin để đồng bộ không gian làm việc Trevo
                </p>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="name">Họ và tên</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Nguyễn Văn A"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="m@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="password">Mật khẩu</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={12}
                  aria-describedby="password-requirements"
                  required
                />
                <p id="password-requirements" className="text-xs text-muted-foreground">
                  Tối thiểu 12 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.
                </p>
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Đang tạo tài khoản..." : "Đăng ký"}
              </Button>

              <div className="relative text-sm text-center after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t after:border-border">
                <span className="relative z-10 px-2 bg-background text-muted-foreground">
                  Hoặc tiếp tục với
                </span>
              </div>

              <div className="text-sm text-center">
                Đã có tài khoản?{" "}
                <a
                  href="/login"
                  className="underline underline-offset-4 hover:text-primary"
                >
                  Đăng nhập
                </a>
              </div>
            </div>
          </form>

          <div className="relative hidden bg-muted md:block">
            <img
              src="https://images.unsplash.com/photo-1555099962-4199c345e5dd?q=80&w=1500&auto=format&fit=crop"
              alt="Hình minh họa"
              className="absolute inset-0 h-full w-full object-cover dark:brightness-[0.2] dark:grayscale"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

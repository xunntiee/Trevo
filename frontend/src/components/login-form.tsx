import { useState } from "react";
import { useLocation } from "react-router-dom";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { getTrevoLogoUrl, trevoBrandName } from "@/lib/brand";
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

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const trevoLogoUrl = getTrevoLogoUrl();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const location = useLocation();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await authClient.signIn.email({
        email,
        password,
      });

      if (error) {
        showError(error.message || "Đăng nhập thất bại");
        return;
      }

      showSuccess("Đăng nhập thành công");

      const redirectTo =
        typeof location.state === "object" &&
        location.state !== null &&
        "from" in location.state &&
        typeof location.state.from === "object" &&
        location.state.from !== null &&
        "pathname" in location.state.from &&
        typeof location.state.from.pathname === "string"
          ? location.state.from.pathname
          : "/";

      try {
        const { data: invitations, error: invitationError } =
          await invitationApi.listUserInvitations();

        if (invitationError) {
          throw new Error(invitationError.message || "Không thể tải lời mời workspace");
        }

        const hasPendingInvitations = (invitations ?? []).some(
          (invitation) => invitation.status === "pending",
        );

        window.location.replace(hasPendingInvitations ? "/onboarding" : redirectTo);
      } catch (invitationFetchError) {
        console.warn(
          "Unable to load workspace invitations after sign-in",
          invitationFetchError,
        );
        window.location.replace("/onboarding");
      }
    } catch (err) {
      console.error(err);
      showError(
        err instanceof Error
          ? err.message
          : "Không thể kết nối đến máy chủ đăng nhập",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="overflow-hidden">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form className="p-6 md:p-8" onSubmit={handleLogin}>
            <div className="flex flex-col gap-6">
              <div className="flex flex-col items-center text-center">
                <div className="mb-4 flex size-20 items-center justify-center overflow-hidden rounded-2xl border bg-white p-2 shadow-sm">
                  <img src={trevoLogoUrl} alt={trevoBrandName} className="h-full w-full object-contain" />
                </div>
                <h1 className="text-2xl font-bold">Chào mừng quay lại</h1>
                <p className="text-balance text-muted-foreground">
                  Đăng nhập vào tài khoản Trevo
                </p>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="grid gap-2">
                <div className="flex items-center">
                  <Label htmlFor="password">Mật khẩu</Label>
                  <a
                    href="/forgot-password"
                    className="ml-auto text-sm underline-offset-2 hover:underline hover:text-primary"
                  >
                    Quên mật khẩu?
                  </a>
                </div>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Đang đăng nhập..." : "Đăng nhập"}
              </Button>

              <div className="relative text-sm text-center after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t after:border-border">
                <span className="relative z-10 px-2 bg-background text-muted-foreground">
                  Hoặc tiếp tục với
                </span>
              </div>

              
              <div className="text-sm text-center">
                Chưa có tài khoản?{" "}
                <a
                  href="/register"
                  className="underline underline-offset-4 hover:text-primary"
                >
                  Đăng ký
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

      <div className="text-balance text-center text-xs text-muted-foreground [&_a]:underline [&_a]:underline-offset-4 hover:[&_a]:text-primary">
        Bằng việc tiếp tục, bạn đồng ý với <a href="#">Điều khoản dịch vụ</a> và{" "}
        <a href="#">Chính sách bảo mật</a> của chúng tôi.
      </div>
    </div>
  );
}

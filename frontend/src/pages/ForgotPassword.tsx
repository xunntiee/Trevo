import { useState } from "react";
import { Link } from "react-router-dom";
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

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const showLocalMailpitHint = typeof window !== "undefined"
    && ["localhost", "127.0.0.1"].includes(window.location.hostname);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const redirectTo = `${window.location.origin}/reset-password`;
      await authClient.requestPasswordReset({ email, redirectTo });
      // Always show success to avoid revealing whether the email exists.
      setSent(true);
    } catch (err) {
      console.error(err);
      setSent(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-svh w-full items-center justify-center bg-gray-50 p-6 md:p-10 dark:bg-zinc-950">
      <div className="w-full max-w-md">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Quên mật khẩu</CardTitle>
            <CardDescription>
              Nhập email tài khoản. Chúng tôi sẽ gửi liên kết để bạn đặt lại mật khẩu.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {sent ? (
              <div className="space-y-4 text-sm">
                <p>
                  Nếu email <span className="font-medium">{email}</span> tồn tại trong hệ thống,
                  bạn sẽ nhận được liên kết đặt lại mật khẩu trong vài phút tới.
                </p>
                <p className="text-muted-foreground">
                  Hãy kiểm tra cả mục Spam/Quảng cáo. Liên kết hết hạn sau 60 phút.
                </p>
                {showLocalMailpitHint ? (
                  <p className="text-muted-foreground">
                    Nếu bạn đang chạy local với Mailpit, hãy mở inbox tại{" "}
                    <a
                      href="http://localhost:18025"
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-4"
                    >
                      http://localhost:18025
                    </a>
                    .
                  </p>
                ) : null}
                <Button asChild className="w-full">
                  <Link to="/login">Quay lại đăng nhập</Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Đang gửi..." : "Gửi liên kết đặt lại"}
                </Button>
                <p className="text-center text-sm">
                  <Link to="/login" className="underline underline-offset-4 hover:text-primary">
                    Quay lại đăng nhập
                  </Link>
                </p>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
